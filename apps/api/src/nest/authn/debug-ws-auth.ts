import { z } from 'zod'
import { loadEnv } from '../../env'
import type { AuthContext } from '../authz/authz.types'
import type { Socket } from 'socket.io'

const AuthSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['customer', 'venue_owner', 'venue_staff', 'moderator']),
})

export type SocketWithAuth = Socket & { data: { auth?: AuthContext } }

/**
 * Dev-only websocket auth middleware.
 *
 * Reads headers:
 * - x-debug-user-id
 * - x-debug-role
 */
export function installDebugWsAuth(server: import('socket.io').Server) {
  const env = loadEnv(process.env)

  server.use((socket, next) => {
    if (!env.ALLOW_INSECURE_DEBUG_AUTH) {
      next(new Error('Debug WS auth is disabled'))
      return
    }

    const s = socket as SocketWithAuth
    const userId = String(socket.handshake.headers['x-debug-user-id'] ?? '')
    const role = String(socket.handshake.headers['x-debug-role'] ?? '')

    const parsed = AuthSchema.safeParse({ userId, role })
    if (!parsed.success) {
      next(new Error('Missing/invalid debug auth headers'))
      return
    }

    s.data.auth = parsed.data
    next()
  })
}
