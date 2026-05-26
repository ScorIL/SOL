import { EntityAuditTimeline } from '@/components/admin/EntityAuditTimeline'
import { getJwtFromCookie } from '@/lib/auth'

export default async function OfferAuditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const token = await getJwtFromCookie()
  return (
    <EntityAuditTimeline
      title="Offer audit"
      entityType="offer"
      entityId={id}
      backHref="/admin/offers"
      backLabel="Offers"
      token={token!}
    />
  )
}
