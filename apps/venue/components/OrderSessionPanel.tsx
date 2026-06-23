import { Button, Column } from '@expo/ui'
import { formatMoneyMinor } from '@sol/shared'

import { SolText } from '@/components/SolText'
import { StatusBadge } from '@/components/StatusBadge'
import SolTheme from '@/constants/SolTheme'
import { useColorScheme } from '@/components/useColorScheme'
import type { OrderSessionRow } from '@/lib/types'

type Props = Readonly<{
  session: OrderSessionRow | null
  busy: boolean
  onRefresh: () => void
  onConfirm?: () => void
  onCancel?: () => void
}>

const STATUS_TONE: Record<string, 'default' | 'success' | 'danger' | 'primary'> = {
  created: 'primary',
  confirmed: 'success',
  cancelled: 'danger',
}

export function OrderSessionPanel({ session, busy, onRefresh, onConfirm, onCancel }: Props) {
  const scheme = useColorScheme()
  const theme = SolTheme[scheme]

  if (!session) {
    return <SolText>Loading order session…</SolText>
  }

  const isOpen = session.status === 'created'
  const tone = STATUS_TONE[session.status] ?? 'default'

  return (
    <Column spacing={12} style={{ width: '100%' }}>
      <StatusBadge label={session.status} tone={tone} />
      <SolText textStyle={{ fontSize: 20, fontWeight: '700' }}>
        {session.venue_name ?? 'Order session'}
      </SolText>
      {session.paid_by_bonus_minor != null && session.paid_by_bonus_minor > 0 ? (
        <SolText textStyle={{ fontSize: 16, color: theme.success, fontWeight: '600' }}>
          {`Paid ${formatMoneyMinor(session.paid_by_bonus_minor, session.currency)} to customer`}
        </SolText>
      ) : isOpen ? (
        <SolText textStyle={{ color: theme.muted }}>
          Confirm to post compensation to the customer wallet.
        </SolText>
      ) : null}
      <SolText textStyle={{ fontSize: 12, color: theme.muted }}>{session.customer_user_id}</SolText>
      <SolText textStyle={{ fontSize: 12, color: theme.muted }}>{session.id}</SolText>
      <Button label="Refresh" variant="outlined" onPress={onRefresh} disabled={busy} />
      {isOpen && onConfirm ? (
        <Button label="Confirm & pay customer" onPress={onConfirm} disabled={busy} />
      ) : null}
      {isOpen && onCancel ? (
        <Button label="Cancel session" variant="outlined" onPress={onCancel} disabled={busy} />
      ) : null}
    </Column>
  )
}
