import Link from 'next/link'
import { DataTable, PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

export default async function VenuesPage() {
  const token = await getJwtFromCookie()
  const rows = await apiFetch<Record<string, unknown>[]>('/admin/venues?limit=50', { token: token! })

  return (
    <div>
      <PageHeader title="Venues" />
      <DataTable
        columns={[
          { key: 'id', label: 'ID' },
          { key: 'name', label: 'Name' },
          { key: 'view', label: '' },
          { key: 'ownerUserId', label: 'Owner' },
          { key: 'timezone', label: 'TZ' },
          { key: 'currency', label: 'Currency' },
          { key: 'dataScope', label: 'Scope' },
          { key: 'audit', label: 'Audit' },
        ]}
        rows={rows.map((v) => ({
          ...v,
          name: (
            <Link
              href={`/admin/venues/${String(v.id)}`}
              className="text-sky-400 hover:underline"
            >
              {String(v.name ?? v.id)}
            </Link>
          ),
          view: (
            <Link href={`/admin/venues/${String(v.id)}`} className="text-sky-400 hover:underline">
              card
            </Link>
          ),
          audit: (
            <Link
              href={`/admin/venues/${String(v.id)}/audit`}
              className="text-sky-400 hover:underline"
            >
              timeline
            </Link>
          ),
        }))}
      />
    </div>
  )
}
