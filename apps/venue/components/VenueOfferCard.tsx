import { formatLimit, formatMoneyMinor } from '@sol/shared'

import { SolCard } from '@/components/SolCard'
import { SolText } from '@/components/SolText'
import { StatusBadge } from '@/components/StatusBadge'
import SolTheme from '@/constants/SolTheme'
import { useColorScheme } from '@/components/useColorScheme'
import { tierRuleSummary } from '@/lib/offer-format'
import type { OfferRow } from '@/lib/types'

type Props = Readonly<{
  offer: OfferRow
  currency?: string
  onPublish?: () => void
  disabled?: boolean
}>

export function VenueOfferCard({ offer, currency = 'RUB', onPublish, disabled }: Props) {
  const scheme = useColorScheme()
  const theme = SolTheme[scheme]
  const tone =
    offer.status === 'published' ? 'success' : offer.status === 'draft' ? 'primary' : 'default'

  return (
    <SolCard onPress={offer.status === 'draft' && onPublish ? onPublish : undefined}>
      <SolText textStyle={{ fontSize: 17, fontWeight: '700' }}>{offer.title}</SolText>
      <StatusBadge label={offer.status} tone={tone} />
      {offer.tier_rules?.length ? (
        <SolText textStyle={{ fontSize: 12, color: theme.muted }}>
          {offer.tier_rules.map((r) => tierRuleSummary(r, currency)).join(' · ')}
        </SolText>
      ) : null}
      <SolText textStyle={{ fontSize: 12, color: theme.muted }}>
        {`Claims ${offer.total_claims_used ?? 0}/${formatLimit(offer.max_total_claims)} · budget ${formatMoneyMinor(offer.budget_committed_minor, currency)}/${offer.budget_total_minor != null ? formatMoneyMinor(offer.budget_total_minor, currency) : '∞'}`}
      </SolText>
      {offer.status === 'draft' && onPublish ? (
        <SolText textStyle={{ fontSize: 13, color: theme.primary, fontWeight: '600' }}>
          Tap to publish
        </SolText>
      ) : null}
    </SolCard>
  )
}
