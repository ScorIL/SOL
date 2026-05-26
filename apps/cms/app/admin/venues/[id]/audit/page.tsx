import { EntityAuditTimeline } from '@/components/admin/EntityAuditTimeline'
import { getJwtFromCookie } from '@/lib/auth'

export default async function VenueAuditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const token = await getJwtFromCookie()
  return (
    <EntityAuditTimeline
      title="Venue audit"
      entityType="venue"
      entityId={id}
      backHref="/admin/venues"
      backLabel="Venues"
      token={token!}
    />
  )
}
