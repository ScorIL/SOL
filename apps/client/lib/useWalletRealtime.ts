import { useEffect, useRef } from 'react'
import { io, type Socket } from 'socket.io-client'

import { realtimeBaseUrl } from './realtime'
import { getJwt } from './auth'

type WsMessage = { kind: 'signal'; type: string; entityId?: string }

/** Subscribe to wallet_changed signals for the authenticated user. */
export function useWalletRealtime(userId: string | null, onRefresh: () => void) {
  const socketRef = useRef<Socket | null>(null)
  const onRefreshRef = useRef(onRefresh)
  onRefreshRef.current = onRefresh

  useEffect(() => {
    if (!userId) return

    let cancelled = false
    let socket: Socket | null = null

    void (async () => {
      const jwt = await getJwt()
      if (!jwt || cancelled) return

      socket = io(`${realtimeBaseUrl()}/realtime`, {
        auth: { token: jwt },
        transports: ['websocket'],
      })
      socketRef.current = socket

      socket.on('connect', () => {
        socket?.emit('join', { room: `user:${userId}` })
      })

      socket.on('msg', (msg: WsMessage) => {
        if (msg.kind === 'signal' && msg.type === 'wallet_changed') {
          onRefreshRef.current()
        }
      })
    })()

    return () => {
      cancelled = true
      socket?.disconnect()
      socketRef.current = null
    }
  }, [userId])
}
