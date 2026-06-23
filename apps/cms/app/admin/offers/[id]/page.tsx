import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { AdminCapabilities, AdminOffer } from '@sol/shared'

import {
  OfferDetailActions,
  OfferDetailSummary,
  OfferTierRulesTable,
} from '@/components/admin/OfferDetail'
import { PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

export default async function OfferDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const token = await getJwtFromCookie()
  const caps = await apiFetch<AdminCapabilities>('/admin/me/capabilities', { token: token! })

  let offer: AdminOffer
  try {
    offer = await apiFetch<AdminOffer>(`/admin/offers/${encodeURIComponent(id)}`, { token: token! })
  } catch {
    notFound()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={offer.title}
        action={
          <Link href="/admin/offers" className="text-sm text-sky-400 hover:underline">
            ← Offers
          </Link>
        }
      />

      <OfferDetailSummary offer={offer} />

      {caps.offers.publish ? (
        <OfferDetailActions offer={offer} token={token!} canPublish={caps.offers.publish} />
      ) : null}

      <section>
        <h3 className="mb-2 text-lg font-medium text-white">Tier rules</h3>
        <OfferTierRulesTable offer={offer} />
      </section>

      <Link
        href={`/admin/offers/${id}/audit`}
        className="inline-block text-sm text-sky-400 hover:underline"
      >
        Audit timeline →
      </Link>
    </div>
  )
}
