import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import type { Server, Socket } from 'socket.io'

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

  @SubscribeMessage('join')
  async join(@ConnectedSocket() socket: Socket, @MessageBody() body: JoinRoomBody) {
    const room = body?.room?.trim()
    if (!room) return { ok: false }
    await socket.join(room)
    return { ok: true, room }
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
