import { Button, Column } from '@expo/ui'
import { formatMoneyMinor } from '@sol/shared'

import { SolCard } from '@/components/SolCard'
import { SolText } from '@/components/SolText'
import SolTheme from '@/constants/SolTheme'
import { useColorScheme } from '@/components/useColorScheme'
import type { OfferClaimRow } from '@/lib/types'

type Props = Readonly<{
  claim: OfferClaimRow
  busy: boolean
  onActivate: () => void
  onCancel: () => void
}>

export function PendingClaimBar({ claim, busy, onActivate, onCancel }: Props) {
  const scheme = useColorScheme()
  const theme = SolTheme[scheme]
  const currency = claim.currency ?? 'RUB'

  return (
    <SolCard>
      <SolText textStyle={{ fontSize: 16, fontWeight: '700', color: theme.success }}>
        Offer claimed
      </SolText>
      <SolText>
        {`Tier ${claim.customer_tier ?? '?'} · payout ${claim.compensation_minor != null ? formatMoneyMinor(claim.compensation_minor, currency) : '—'}`}
      </SolText>
      <Column spacing={8} style={{ width: '100%' }}>
        <Button label="Activate order session" onPress={onActivate} disabled={busy} />
        <Button label="Cancel claim" variant="outlined" onPress={onCancel} disabled={busy} />
      </Column>
    </SolCard>
  )
}
