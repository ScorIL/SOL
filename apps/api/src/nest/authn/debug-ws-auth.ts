import { z } from 'zod'
import { loadEnv } from '../../env'
import type { AuthContext } from '../authz/authz.types'
import type { Socket } from 'socket.io'

const AuthSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(['customer', 'venue_owner', 'venue_staff', 'moderator']),
  dataScope: z.enum(['real', 'qa', 'dev']).optional(),
})

export type SocketWithAuth = Socket & { data: { auth?: AuthContext } }

/**
 * Dev-only websocket auth middleware.
 *
 * Reads headers:
 * - x-debug-user-id
 * - x-debug-role
 * - x-debug-data-scope (optional)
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
    const dataScopeRaw = String(socket.handshake.headers['x-debug-data-scope'] ?? '')
    const dataScope = dataScopeRaw.trim() || undefined

    // In debug mode, keep JWT WS auth as the primary auth. Apply debug override only if headers are present.
    if (!userId.trim() && !role.trim() && !dataScope) {
      next()
      return
    }

    const parsed = AuthSchema.safeParse({ userId, role, dataScope })
    if (!parsed.success) {
      next(new Error('Missing/invalid debug auth headers'))
      return
    }

    s.data.auth = {
      userId: parsed.data.userId,
      role: parsed.data.role,
      dataScope: parsed.data.dataScope ?? 'real',
    }
    next()
  })
}
