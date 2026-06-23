import { useCallback, useEffect, useState } from 'react'
import { Stack } from 'expo-router'
import { Button, Column, TextInput, useNativeState } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { VenueOfferCard } from '@/components/VenueOfferCard'
import { apiGet, apiPost } from '@/lib/api'
import type { OfferRow, VenueRow } from '@/lib/types'

const TIER_SLOTS_TEMPLATE = {
  title: 'Tier slots promo',
  description: 'Compensation in minor units. Omit caps for unlimited at that level.',
  budgetTotalMinor: 30000,
  maxTotalClaims: null as number | null,
  tierRules: [
    { customerTier: 5, maxClaims: 5, compensationMinor: 5000 },
    { customerTier: 4, maxClaims: 5, compensationMinor: 6000 },
    { customerTier: 1, maxClaims: 3, compensationMinor: 10000 },
  ],
}

export default function OffersTabScreen() {
  const [venues, setVenues] = useState<VenueRow[]>([])
  const [selectedVenue, setSelectedVenue] = useState<VenueRow | null>(null)
  const [offers, setOffers] = useState<OfferRow[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleState = useNativeState(TIER_SLOTS_TEMPLATE.title)
  const budgetState = useNativeState(String(TIER_SLOTS_TEMPLATE.budgetTotalMinor))
  const maxClaimsState = useNativeState('')

  const pickVenue = useCallback(async (venue: VenueRow) => {
    setSelectedVenue(venue)
    setError(null)
    try {
      const drafts = await apiGet<OfferRow[]>(`/venues/${venue.id}/offers?limit=30&status=draft`)
      const published = await apiGet<OfferRow[]>(
        `/venues/${venue.id}/offers?limit=30&status=published`,
      )
      setOffers([...drafts, ...published])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  const loadMyVenues = useCallback(async () => {
    setError(null)
    try {
      const rows = await apiGet<VenueRow[]>('/me/venues')
      setVenues(rows)
      if (rows.length === 1) {
        await pickVenue(rows[0]!)
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [pickVenue])

  useEffect(() => {
    void loadMyVenues()
  }, [loadMyVenues])

  async function createFromTemplate() {
    if (!selectedVenue) return
    setBusy(true)
    setError(null)
    try {
      const budgetRaw = budgetState.value.trim()
      const budgetTotalMinor = budgetRaw ? Number.parseInt(budgetRaw, 10) : null
      const maxClaimsRaw = maxClaimsState.value.trim()
      const maxTotalClaims = maxClaimsRaw ? Number.parseInt(maxClaimsRaw, 10) : null
      await apiPost<OfferRow>(`/venues/${selectedVenue.id}/offers`, {
        title: titleState.value.trim() || TIER_SLOTS_TEMPLATE.title,
        description: TIER_SLOTS_TEMPLATE.description,
        budgetTotalMinor: Number.isFinite(budgetTotalMinor) ? budgetTotalMinor : null,
        maxTotalClaims: Number.isFinite(maxTotalClaims) ? maxTotalClaims : null,
        tierRules: TIER_SLOTS_TEMPLATE.tierRules,
      })
      await pickVenue(selectedVenue)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function publishOffer(offerId: string) {
    setBusy(true)
    setError(null)
    try {
      await apiPost<OfferRow>(`/offers/${offerId}/publish`)
      if (selectedVenue) await pickVenue(selectedVenue)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Offers' }} />
      <SolScreen title="Venue offers">
        <SolText>Create tier-based offers and publish them for customers to discover.</SolText>

        {!selectedVenue ? (
          venues.map((v) => (
            <Button key={v.id} label={v.name} variant="outlined" onPress={() => pickVenue(v)} />
          ))
        ) : (
          <>
            <SolText textStyle={{ fontWeight: '600' }}>{selectedVenue.name}</SolText>
            <Button label="← Venues" variant="text" onPress={() => setSelectedVenue(null)} />

            <Column spacing={8} style={{ width: '100%' }}>
              <TextInput value={titleState} placeholder="Offer title" />
              <TextInput
                value={budgetState}
                placeholder="Offer budget (minor units, empty = ∞)"
                keyboardType="number-pad"
              />
              <TextInput
                value={maxClaimsState}
                placeholder="Max total claims (empty = ∞)"
                keyboardType="number-pad"
              />
              <Button
                label="Create draft from template"
                onPress={createFromTemplate}
                disabled={busy}
              />
            </Column>

            {offers.map((o) => (
              <VenueOfferCard
                key={o.id}
                offer={o}
                currency={selectedVenue.currency}
                onPublish={o.status === 'draft' ? () => publishOffer(o.id) : undefined}
                disabled={busy}
              />
            ))}
          </>
        )}

        {error ? <SolText textStyle={{ color: '#ef4444' }}>{error}</SolText> : null}
      </SolScreen>
    </>
  )
}
