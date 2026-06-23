import { io, type Socket } from 'socket.io-client'

import { API_BASE_URL } from './config'
import { getJwt } from './auth'
import type { OrderSessionRow } from './types'

type WsMessage =
  | { kind: 'signal'; type: string; entityId?: string }
  | { kind: 'order_session_snapshot'; orderSessionId: string; snapshot: unknown }

export function realtimeBaseUrl(): string {
  return API_BASE_URL.replace(/\/$/, '').replace(/^http/i, (m) => (m.toLowerCase() === 'https' ? 'wss' : 'ws'))
}

export function patchFromSnapshot(
  snapshot: unknown,
  orderSessionId: string,
): Partial<OrderSessionRow> | null {
  if (!snapshot || typeof snapshot !== 'object') return null
  const s = snapshot as Record<string, unknown>
  return {
    id: orderSessionId,
    ...(typeof s.status === 'string' ? { status: s.status } : {}),
    ...(typeof s.venueId === 'string' ? { venue_id: s.venueId } : {}),
    ...(typeof s.customerUserId === 'string' ? { customer_user_id: s.customerUserId } : {}),
  } as Partial<OrderSessionRow>
}

export async function connectOrderSessionSocket(orderSessionId: string): Promise<Socket | null> {
  const jwt = await getJwt()
  if (!jwt) return null

  const socket = io(`${realtimeBaseUrl()}/realtime`, {
    auth: { token: jwt },
    transports: ['websocket'],
  })

  socket.on('connect', () => {
    socket.emit('join', { room: `order:${orderSessionId}` })
  })

  return socket
}

export function subscribeOrderSessionMessages(
  socket: Socket,
  orderSessionId: string,
  handlers: Readonly<{
    onSnapshot: (patch: Partial<OrderSessionRow>) => void
    onSignalRefresh: () => void
  }>,
): () => void {
  const onMsg = (msg: WsMessage) => {
    if (msg.kind === 'order_session_snapshot' && msg.orderSessionId === orderSessionId) {
      const patch = patchFromSnapshot(msg.snapshot, orderSessionId)
      if (patch) handlers.onSnapshot(patch)
      return
    }
    if (msg.kind === 'signal' && msg.type === 'order_session_updated') {
      handlers.onSignalRefresh()
    }
  }

  socket.on('msg', onMsg)
  return () => socket.off('msg', onMsg)
}
