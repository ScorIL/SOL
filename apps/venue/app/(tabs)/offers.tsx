import { useCallback, useState } from 'react'
import { Stack } from 'expo-router'
import { Button, TextInput, useNativeState } from '@expo/ui'

import { SolScreen } from '@/components/SolScreen'
import { SolText } from '@/components/SolText'
import { apiGet, apiPost } from '@/lib/api'
import { limitLabel, tierRuleLabel } from '@/lib/offer-format'
import type { OfferRow, VenueRow } from '@/lib/types'

/** Omit maxClaims / maxBudgetMinor / budgetTotalMinor / maxTotalClaims for unlimited at that level. */
const TIER_SLOTS_TEMPLATE = {
  title: 'Tier slots promo',
  description: 'All amounts in minor units. Null/omit = no cap at that level.',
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

  const loadMyVenues = useCallback(async () => {
    setError(null)
    try {
      const rows = await apiGet<VenueRow[]>('/me/venues')
      setVenues(rows)
      setSelectedVenue(null)
      setOffers([])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  async function pickVenue(venue: VenueRow) {
    setSelectedVenue(venue)
    setError(null)
    try {
      const rows = await apiGet<OfferRow[]>(
        `/venues/${venue.id}/offers?limit=30&status=draft`,
      )
      const published = await apiGet<OfferRow[]>(
        `/venues/${venue.id}/offers?limit=30&status=published`,
      )
      setOffers([...rows, ...published])
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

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

  function offerDetail(o: OfferRow) {
    const rules = o.tier_rules?.map(tierRuleLabel).join(' · ') ?? 'no rules'
    return `${o.title} [${o.status}] ${rules} | claims ${o.total_claims_used ?? 0}/${limitLabel(o.max_total_claims)} budget ${o.budget_committed_minor}/${limitLabel(o.budget_total_minor)}`
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Offers' }} />
      <SolScreen title="Venue offers">
        <SolText>
          Offer-level: optional maxTotalClaims and budgetTotalMinor (∞ if empty). Per tier:
          compensationMinor required; maxClaims and maxBudgetMinor optional.
        </SolText>
        <Button label="Load my venues" onPress={loadMyVenues} />

        {!selectedVenue ? (
          venues.map((v) => (
            <Button key={v.id} label={v.name} variant="outlined" onPress={() => pickVenue(v)} />
          ))
        ) : (
          <>
            <SolText textStyle={{ fontWeight: '600' }}>{selectedVenue.name}</SolText>
            <Button label="← Venues" variant="text" onPress={() => setSelectedVenue(null)} />

            <TextInput value={titleState} placeholder="Offer title" />
            <TextInput
              value={budgetState}
              placeholder="Offer budget minor (empty = ∞)"
              keyboardType="number-pad"
            />
            <TextInput
              value={maxClaimsState}
              placeholder="Offer max total claims (empty = ∞)"
              keyboardType="number-pad"
            />
            <Button
              label="Create draft (tier template)"
              onPress={createFromTemplate}
              disabled={busy}
            />

            {offers.map((o) => (
              <Button
                key={o.id}
                label={offerDetail(o)}
                variant="outlined"
                onPress={() => (o.status === 'draft' ? publishOffer(o.id) : undefined)}
                disabled={busy || o.status !== 'draft'}
              />
            ))}
          </>
        )}

        {error ? <SolText textStyle={{ color: '#ef4444' }}>{error}</SolText> : null}
      </SolScreen>
    </>
  )
}
