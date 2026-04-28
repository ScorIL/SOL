import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import { Inject } from '@nestjs/common'
import type { Server, Socket } from 'socket.io'
import { z } from 'zod'
import { loadEnv } from '../env'
import { AuthorizationService } from './authz/authorization.service'
import { parseRoom } from './authz/authz.types'

export type WsSignal = Readonly<{
  kind: 'signal'
  type: string
  entityId?: string
}>

export type WsOrderSessionSnapshot = Readonly<{
  kind: 'order_session_snapshot'
  orderSessionId: string
  snapshot: unknown
}>

export type WsMessage = WsSignal | WsOrderSessionSnapshot

type JoinRoomBody = Readonly<{ room: string }>

/**
 * Rooms:
 * - user:<userId>
 * - venue:<venueId>
 * - order:<orderSessionId>
 *
 * MVP note: room join is unauthenticated; we'll put JWT/guards/ACL next.
 */
@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: true },
})
export class RealtimeGateway {
  @WebSocketServer()
  server!: Server

  private readonly env = loadEnv(process.env)

  constructor(@Inject(AuthorizationService) private readonly authz: AuthorizationService) {}

  @SubscribeMessage('join')
  async join(@ConnectedSocket() socket: Socket, @MessageBody() body: JoinRoomBody) {
    const room = body?.room?.trim()
    if (!room) return { ok: false }

    const parsed = parseRoom(room)
    if (!parsed) return { ok: false }

    // MVP: debug auth only. In production this must be replaced by BetterAuth / JWT verification.
    if (!this.env.ALLOW_INSECURE_DEBUG_AUTH) return { ok: false }

    const authSchema = z.object({
      userId: z.string().uuid(),
      role: z.enum(['customer', 'venue_owner', 'venue_staff', 'moderator']),
    })
    const auth = authSchema.parse(socket.handshake.auth ?? {})

    const ok = await this.authz.canJoinRoom(auth, parsed)
    if (!ok) return { ok: false }

    await socket.join(parsed.raw)
    return { ok: true, room: parsed.raw }
  }

  emitSignalToUser(userId: string, signal: Omit<WsSignal, 'kind'>) {
    const msg: WsSignal = { kind: 'signal', ...signal }
    this.server.to(`user:${userId}`).emit('msg', msg)
  }

  emitSignalToVenue(venueId: string, signal: Omit<WsSignal, 'kind'>) {
    const msg: WsSignal = { kind: 'signal', ...signal }
    this.server.to(`venue:${venueId}`).emit('msg', msg)
  }

  emitOrderSessionSnapshot(orderSessionId: string, snapshot: unknown) {
    const msg: WsOrderSessionSnapshot = {
      kind: 'order_session_snapshot',
      orderSessionId,
      snapshot,
    }
    this.server.to(`order:${orderSessionId}`).emit('msg', msg)
  }
}
