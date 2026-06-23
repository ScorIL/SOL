import { useCallback, useEffect, useState } from 'react'
import { Stack, router, type Href } from 'expo-router'
import { Button, Column, TextInput, useNativeState } from '@expo/ui'

import { OfferCard } from '@/components/OfferCard'
import { PendingClaimBar } from '@/components/PendingClaimBar'
import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { apiGet, apiPost } from '@/lib/api'
import type { OfferClaimRow, DiscoveredOfferRow, OfferRow } from '@/lib/types'

export default function OffersTabScreen() {
  const [offers, setOffers] = useState<DiscoveredOfferRow[]>([])
  const [pendingClaim, setPendingClaim] = useState<OfferClaimRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [openNow, setOpenNow] = useState(false)
  const timezoneState = useNativeState('Europe/Moscow')
  const [error, setError] = useState<string | null>(null)

  const loadOffers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ limit: '30' })
      const tz = timezoneState.value.trim()
      if (tz) params.set('timezone', tz)
      if (openNow) params.set('openNow', 'true')
      const rows = await apiGet<DiscoveredOfferRow[]>(`/offers?${params.toString()}`)
      setOffers(rows)
      if (rows.length === 0) setError('No published offers match your filters.')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [openNow, timezoneState.value])

  useEffect(() => {
    void loadOffers()
  }, [loadOffers])

  async function cancelClaim() {
    if (!pendingClaim) return
    setBusy(true)
    setError(null)
    try {
      await apiPost<OfferClaimRow>(`/offer-claims/${pendingClaim.id}/cancel`)
      setPendingClaim(null)
      await loadOffers()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function claimOffer(offer: OfferRow) {
    setBusy(true)
    setError(null)
    try {
      const claim = await apiPost<OfferClaimRow>(`/offers/${offer.id}/claims`)
      setPendingClaim(claim)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function activateClaim() {
    if (!pendingClaim) return
    setBusy(true)
    setError(null)
    try {
      const session = await apiPost<{ id: string }>(`/offer-claims/${pendingClaim.id}/activate`)
      setPendingClaim(null)
      router.push(`/order/${session.id}` as Href)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Offers' }} />
      <SolScreen title="Discover offers">
        <SolText>
          Browse published offers, claim one that matches your tier, then activate to show staff a QR
          code.
        </SolText>

        <Column spacing={8} style={{ width: '100%' }}>
          <TextInput value={timezoneState} placeholder="Timezone (IANA, e.g. Europe/Moscow)" />
          <Button
            label={openNow ? 'Open now: ON (8–22 local)' : 'Open now: OFF'}
            variant="text"
            onPress={() => setOpenNow((v) => !v)}
          />
          <Button label={loading ? 'Loading…' : 'Refresh offers'} onPress={loadOffers} disabled={loading} />
        </Column>

        {pendingClaim ? (
          <PendingClaimBar
            claim={pendingClaim}
            busy={busy}
            onActivate={activateClaim}
            onCancel={cancelClaim}
          />
        ) : null}

        {offers.map((o) => (
          <OfferCard key={o.id} offer={o} onPress={() => claimOffer(o)} disabled={busy || Boolean(pendingClaim)} />
        ))}

        {error ? <SolText textStyle={{ color: '#ef4444' }}>{error}</SolText> : null}
      </SolScreen>
    </>
  )
}
