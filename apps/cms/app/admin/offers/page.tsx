import { DataTable, PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

export default async function OffersPage() {
  const token = await getJwtFromCookie()
  const rows = await apiFetch<Record<string, unknown>[]>('/admin/offers?limit=50', { token: token! })

  return (
    <div>
      <PageHeader title="Offers" />
      <DataTable
        columns={[
          { key: 'id', label: 'ID' },
          { key: 'venueId', label: 'Venue' },
          { key: 'title', label: 'Title' },
          { key: 'status', label: 'Status' },
          { key: 'dataScope', label: 'Scope' },
        ]}
        rows={rows}
      />
    </div>
  )
}
