import Link from 'next/link'
import { DataTable, PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'
import type { AdminCapabilities, AdminOffer } from '@sol/shared'

export default async function OffersPage() {
  const token = await getJwtFromCookie()
  const caps = await apiFetch<AdminCapabilities>('/admin/me/capabilities', { token: token! })
  const rows = await apiFetch<AdminOffer[]>('/admin/offers?limit=50', { token: token! })

  return (
    <div>
      <PageHeader
        title="Offers"
        action={
          caps.offers.write ? (
            <Link
              href="/admin/offers/new"
              className="rounded bg-sky-600 px-3 py-1.5 text-sm text-white hover:bg-sky-500"
            >
              New offer
            </Link>
          ) : null
        }
      />
      <DataTable
        columns={[
          { key: 'title', label: 'Title' },
          { key: 'status', label: 'Status' },
          { key: 'venueId', label: 'Venue' },
          { key: 'dataScope', label: 'Scope' },
          { key: 'detail', label: '' },
          { key: 'audit', label: 'Audit' },
        ]}
        rows={rows.map((o) => ({
          ...o,
          detail: (
            <Link href={`/admin/offers/${o.id}`} className="text-sky-400 hover:underline">
              view
            </Link>
          ),
          audit: (
            <Link href={`/admin/offers/${String(o.id)}/audit`} className="text-sky-400 hover:underline">
              timeline
            </Link>
          ),
        }))}
      />
    </div>
  )
}
