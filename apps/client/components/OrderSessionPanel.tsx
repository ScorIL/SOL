import { Button, Column } from '@expo/ui'

import { SolText } from '@/components/SolText'
import type { OrderSessionRow } from '@/lib/types'

type Props = Readonly<{
  session: OrderSessionRow | null
  busy: boolean
  onRefresh: () => void
  onCancel?: () => void
}>

export function OrderSessionPanel({ session, busy, onRefresh, onCancel }: Props) {
  if (!session) {
    return <SolText>No session loaded.</SolText>
  }

  const canCancel = session.status === 'created' && onCancel

  return (
    <Column spacing={10} style={{ width: '100%' }}>
      <SolText textStyle={{ fontSize: 18, fontWeight: '600' }}>{`Status: ${session.status}`}</SolText>
      <SolText>{`Venue: ${session.venue_name ?? session.venue_id}`}</SolText>
      <SolText>{`Currency: ${session.currency}`}</SolText>
      <SolText textStyle={{ fontSize: 12 }}>{`Order: ${session.id}`}</SolText>
      <Button label="Refresh" variant="outlined" onPress={onRefresh} disabled={busy} />
      {canCancel ? (
        <Button label="Cancel order" variant="outlined" onPress={onCancel} disabled={busy} />
      ) : null}
    </Column>
  )
}
