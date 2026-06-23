import { useEffect } from 'react'

import type { OrderSessionRow } from './types'
import { connectOrderSessionSocket, subscribeOrderSessionMessages } from './realtime'

export function useOrderSessionRealtime(
  orderSessionId: string,
  onSnapshot: (patch: Partial<OrderSessionRow>) => void,
  onSignalRefresh: () => void,
  enabled = true,
) {
  useEffect(() => {
    if (!enabled || !orderSessionId) return

    let socket: Awaited<ReturnType<typeof connectOrderSessionSocket>> = null
    let unsub: (() => void) | undefined
    let cancelled = false

    void (async () => {
      socket = await connectOrderSessionSocket(orderSessionId)
      if (cancelled || !socket) return
      unsub = subscribeOrderSessionMessages(socket, orderSessionId, {
        onSnapshot,
        onSignalRefresh,
      })
    })()

    return () => {
      cancelled = true
      unsub?.()
      socket?.disconnect()
    }
  }, [orderSessionId, enabled, onSnapshot, onSignalRefresh])
}
