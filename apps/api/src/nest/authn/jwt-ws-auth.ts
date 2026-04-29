import type { Server } from 'socket.io'
import type { Socket } from 'socket.io'
import type { AuthContext } from '../authz/authz.types'
import { getBearerTokenFromAuthHeader, verifyJwtToAuthContext } from './jwt'

export type SocketWithAuth = Socket & { data: { auth?: AuthContext } }

/**
 * Websocket JWT auth middleware.
 *
 * Reads token from:
 * - Authorization: Bearer <token> header
 * - or handshake.auth.token
 */
export function installJwtWsAuth(server: Server) {
  server.use(async (socket, next) => {
    try {
      const s = socket as SocketWithAuth
      const header = socket.handshake.headers['authorization']
      const tokenFromHeader =
        typeof header === 'string' ? getBearerTokenFromAuthHeader(header) : null

      const tokenFromAuth =
        typeof (socket.handshake.auth as any)?.token === 'string'
          ? String((socket.handshake.auth as any).token)
          : null

      const token = tokenFromHeader ?? tokenFromAuth
      if (!token) {
        next(new Error('Missing bearer token'))
        return
      }

      s.data.auth = await verifyJwtToAuthContext(token)
      next()
    } catch {
      next(new Error('Invalid token'))
    }
  })
}
