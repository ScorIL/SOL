import { useCallback, useState } from 'react'
import { Stack, router, type Href } from 'expo-router'
import { Button } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { apiGet, apiPost } from '@/lib/api'
import type { OrderSessionRow, VenueRow } from '@/lib/types'

export default function OrderTabScreen() {
  const [venues, setVenues] = useState<VenueRow[]>([])
  const [busyVenueId, setBusyVenueId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadVenues = useCallback(async () => {
    setError(null)
    try {
      const rows = await apiGet<VenueRow[]>('/venues?limit=30')
      setVenues(rows)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  async function startOrder(venueId: string) {
    setBusyVenueId(venueId)
    setError(null)
    try {
      const session = await apiPost<OrderSessionRow>('/order-sessions', { venueId })
      router.push(`/order/${session.id}` as Href)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusyVenueId(null)
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Order' }} />
      <SolScreen title="Start order">
        <SolText>Pick a venue to open an order session (customer JWT required).</SolText>
        <Button label="Load venues" onPress={loadVenues} />
        {venues.length === 0 ? (
          <SolText>No venues loaded yet.</SolText>
        ) : (
          venues.map((v) => (
            <Button
              key={v.id}
              label={`${v.name} · ${v.currency}`}
              variant="outlined"
              onPress={() => startOrder(v.id)}
              disabled={busyVenueId === v.id}
            />
          ))
        )}
        {error ? <SolText textStyle={{ color: '#ef4444' }}>{error}</SolText> : null}
      </SolScreen>
    </>
  )
}
