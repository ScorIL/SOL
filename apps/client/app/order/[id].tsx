import { useCallback, useState } from 'react'
import { Stack, useFocusEffect, useLocalSearchParams } from 'expo-router'

import { OrderSessionPanel } from '@/components/OrderSessionPanel'
import { OrderSessionQr } from '@/components/OrderSessionQr'
import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { apiGet, apiPost } from '@/lib/api'
import type { OrderSessionRow } from '@/lib/types'
import { useOrderSessionRealtime } from '@/lib/useOrderSessionRealtime'

export default function ClientOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const orderSessionId = typeof id === 'string' ? id : ''

  const [session, setSession] = useState<OrderSessionRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!orderSessionId) return
    setError(null)
    setBusy(true)
    try {
      const row = await apiGet<OrderSessionRow>(`/order-sessions/${orderSessionId}`)
      setSession(row)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }, [orderSessionId])

  const applySnapshot = useCallback((patch: Partial<OrderSessionRow>) => {
    setSession((prev) => (prev ? { ...prev, ...patch } : prev))
  }, [])

  useOrderSessionRealtime(orderSessionId, applySnapshot, load, Boolean(orderSessionId))

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function cancel() {
    if (!orderSessionId) return
    setError(null)
    setBusy(true)
    try {
      const row = await apiPost<OrderSessionRow>(`/order-sessions/${orderSessionId}/cancel`)
      setSession(row)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Your order' }} />
      <SolScreen title="Order session">
        {!orderSessionId ? (
          <SolText textStyle={{ color: '#ef4444' }}>Missing order id</SolText>
        ) : (
          <>
            <OrderSessionPanel session={session} busy={busy} onRefresh={load} onCancel={cancel} />
            {session?.status === 'created' ? (
              <>
                <OrderSessionQr orderSessionId={orderSessionId} />
              </>
            ) : null}
          </>
        )}
        {error ? <SolText textStyle={{ color: '#ef4444' }}>{error}</SolText> : null}
      </SolScreen>
    </>
  )
}
