import Link from 'next/link'

import { OfferCreateForm } from '@/components/admin/OfferForm'
import { PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'
import type { AdminVenue } from '@sol/shared'

export default async function NewOfferPage() {
  const token = await getJwtFromCookie()
  const venues = await apiFetch<AdminVenue[]>('/admin/venues?limit=100', { token: token! })

  return (
    <div>
      <PageHeader
        title="New offer"
        action={
          <Link href="/admin/offers" className="text-sm text-sky-400 hover:underline">
            ← Offers
          </Link>
        }
      />
      {venues.length === 0 ? (
        <p className="text-slate-400">Create a venue first.</p>
      ) : (
        <OfferCreateForm
          venues={venues.map((v) => ({ id: v.id, name: v.name }))}
          token={token!}
        />
      )}
    </div>
  )
}
