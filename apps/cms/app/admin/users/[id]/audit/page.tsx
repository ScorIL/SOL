import { EntityAuditTimeline } from '@/components/admin/EntityAuditTimeline'
import { getJwtFromCookie } from '@/lib/auth'

export default async function UserAuditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const token = await getJwtFromCookie()
  return (
    <EntityAuditTimeline
      title="User audit"
      entityType="app_user"
      entityId={id}
      backHref="/admin/users"
      backLabel="Users"
      token={token!}
    />
  )
}
