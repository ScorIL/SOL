import { useCallback, useState } from 'react'
import { Stack, router, type Href } from 'expo-router'
import { Button, TextInput, useNativeState } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { apiGet, apiPost } from '@/lib/api'
import { limitLabel, tierRuleLabel } from '@/lib/offer-format'
import type { OfferClaimRow, DiscoveredOfferRow, OfferRow, VenueRow } from '@/lib/types'

export default function OrderTabScreen() {
  const [venues, setVenues] = useState<VenueRow[]>([])
  const [selectedVenue, setSelectedVenue] = useState<VenueRow | null>(null)
  const [offers, setOffers] = useState<OfferRow[]>([])
  const [pendingClaim, setPendingClaim] = useState<OfferClaimRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [browseAll, setBrowseAll] = useState(false)
  const [openNow, setOpenNow] = useState(false)
  const timezoneState = useNativeState('Europe/Moscow')
  const [error, setError] = useState<string | null>(null)

  const loadVenues = useCallback(async () => {
    setError(null)
    try {
      const rows = await apiGet<VenueRow[]>('/venues?limit=30')
      setVenues(rows)
      setSelectedVenue(null)
      setOffers([])
      setPendingClaim(null)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  async function loadAllOffers() {
    setBrowseAll(true)
    setSelectedVenue(null)
    setOffers([])
    setPendingClaim(null)
    setError(null)
    try {
      const params = new URLSearchParams({ limit: '30' })
      const tz = timezoneState.value.trim()
      if (tz) params.set('timezone', tz)
      if (openNow) params.set('openNow', 'true')
      const rows = await apiGet<DiscoveredOfferRow[]>(`/offers?${params.toString()}`)
      setOffers(rows)
      if (rows.length === 0) setError('No published offers match filters.')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  async function cancelClaim() {
    if (!pendingClaim) return
    setBusy(true)
    setError(null)
    try {
      await apiPost<OfferClaimRow>(`/offer-claims/${pendingClaim.id}/cancel`)
      setPendingClaim(null)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  function pendingClaimActions() {
    if (!pendingClaim) return null
    return (
      <>
        <SolText textStyle={{ color: '#22c55e' }}>
          {`Claimed tier ${pendingClaim.customer_tier ?? '?'} — payout ${pendingClaim.compensation_minor ?? '?'} ${pendingClaim.currency ?? ''}`}
        </SolText>
        <Button label="Activate order session" onPress={activateClaim} disabled={busy} />
        <Button label="Cancel claim" variant="outlined" onPress={cancelClaim} disabled={busy} />
      </>
    )
  }

  async function pickVenue(venue: VenueRow) {
    setBrowseAll(false)
    setSelectedVenue(venue)
    setOffers([])
    setPendingClaim(null)
    setError(null)
    try {
      const rows = await apiGet<OfferRow[]>(`/venues/${venue.id}/offers?limit=30`)
      setOffers(rows)
      if (rows.length === 0) {
        setError('No published offers at this venue. Ask staff to create and publish one.')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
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

  function offerLabel(o: OfferRow) {
    const parts = [o.title]
    const discovered = o as DiscoveredOfferRow
    if (discovered.venue_name) parts.unshift(discovered.venue_name)
    if (o.tier_rules?.length) {
      parts.push(o.tier_rules.map(tierRuleLabel).join('; '))
    }
    parts.push(
      `offer claims ${o.total_claims_used ?? 0}/${limitLabel(o.max_total_claims)}`,
    )
    parts.push(
      `offer budget ${o.budget_committed_minor}/${limitLabel(o.budget_total_minor)}`,
    )
    return parts.join(' · ')
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Offers' }} />
      <SolScreen title="Offers & orders">
        <SolText>
          Pick a venue, claim a published offer (tier / wallet rules apply), then activate to open an
          order session for staff to confirm.
        </SolText>
        <Button label="Load venues" onPress={loadVenues} />
        <Button label="Browse all offers" variant="outlined" onPress={loadAllOffers} />
        <TextInput value={timezoneState} placeholder="Venue timezone (IANA)" />
        <Button
          label={openNow ? 'Open now: ON (8–22 local)' : 'Open now: OFF'}
          variant="text"
          onPress={() => setOpenNow((v) => !v)}
        />

        {!selectedVenue && !browseAll ? (
          venues.length === 0 ? (
            <SolText>No venues loaded yet.</SolText>
          ) : (
            venues.map((v) => (
              <Button
                key={v.id}
                label={`${v.name} · ${v.currency}`}
                variant="outlined"
                onPress={() => pickVenue(v)}
              />
            ))
          )
        ) : browseAll ? (
          <>
            <SolText textStyle={{ fontWeight: '600' }}>All published offers</SolText>
            <Button
              label="← Back"
              variant="text"
              onPress={() => {
                setBrowseAll(false)
                setOffers([])
                setPendingClaim(null)
              }}
            />
            {offers.map((o) => (
              <Button
                key={o.id}
                label={offerLabel(o)}
                variant="outlined"
                onPress={() => claimOffer(o)}
                disabled={busy}
              />
            ))}
            {pendingClaimActions()}
          </>
        ) : (
          <>
            <SolText textStyle={{ fontWeight: '600' }}>{selectedVenue?.name}</SolText>
            <Button
              label="← All venues"
              variant="text"
              onPress={() => {
                setSelectedVenue(null)
                setOffers([])
                setPendingClaim(null)
              }}
            />
            {offers.map((o) => (
              <Button
                key={o.id}
                label={offerLabel(o)}
                variant="outlined"
                onPress={() => claimOffer(o)}
                disabled={busy}
              />
            ))}
            {pendingClaimActions()}
          </>
        )}

        {error ? <SolText textStyle={{ color: '#ef4444' }}>{error}</SolText> : null}
      </SolScreen>
    </>
  )
}
