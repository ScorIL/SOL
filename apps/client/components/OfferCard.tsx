import { formatLimit, formatMoneyMinor } from '@sol/shared'

import { SolCard } from '@/components/SolCard'
import { SolText } from '@/components/SolText'
import { StatusBadge } from '@/components/StatusBadge'
import SolTheme from '@/constants/SolTheme'
import { useColorScheme } from '@/components/useColorScheme'
import { tierRuleSummary } from '@/lib/offer-format'
import type { DiscoveredOfferRow, OfferRow } from '@/lib/types'

type Props = Readonly<{
  offer: OfferRow | DiscoveredOfferRow
  currency?: string
  onPress?: () => void
  disabled?: boolean
}>

export function OfferCard({ offer, currency, onPress, disabled }: Props) {
  const scheme = useColorScheme()
  const theme = SolTheme[scheme]
  const discovered = offer as DiscoveredOfferRow
  const cur = currency ?? discovered.venue_currency ?? 'RUB'
  const topTier = offer.tier_rules?.[0]

  return (
    <SolCard onPress={disabled ? undefined : onPress}>
      <SolText textStyle={{ fontSize: 17, fontWeight: '700' }}>{offer.title}</SolText>
      {discovered.venue_name ? (
        <SolText textStyle={{ color: theme.muted, fontSize: 14 }}>{discovered.venue_name}</SolText>
      ) : null}
      {offer.description ? (
        <SolText textStyle={{ fontSize: 14, color: theme.muted }}>{offer.description}</SolText>
      ) : null}
      <StatusBadge label={offer.status} tone={offer.status === 'published' ? 'success' : 'default'} />
      {topTier ? (
        <SolText textStyle={{ fontSize: 13 }}>
          {`From ${formatMoneyMinor(topTier.compensation_minor, cur)} · tier ${topTier.customer_tier}`}
        </SolText>
      ) : null}
      {offer.tier_rules?.length ? (
        <SolText textStyle={{ fontSize: 12, color: theme.muted }}>
          {offer.tier_rules.slice(0, 3).map((r) => tierRuleSummary(r, cur)).join(' · ')}
        </SolText>
      ) : null}
      <SolText textStyle={{ fontSize: 12, color: theme.muted }}>
        {`Claims ${offer.total_claims_used ?? 0}/${formatLimit(offer.max_total_claims)} · budget ${formatMoneyMinor(offer.budget_committed_minor, cur)}/${offer.budget_total_minor != null ? formatMoneyMinor(offer.budget_total_minor, cur) : '∞'}`}
      </SolText>
    </SolCard>
  )
}
