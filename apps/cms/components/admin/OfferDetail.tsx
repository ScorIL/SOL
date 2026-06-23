'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { AdminOffer } from '@sol/shared'
import { formatLimit, formatMoneyMinor } from '@sol/shared'

import { apiBaseUrl } from '@/lib/api'

type Props = Readonly<{
  offer: AdminOffer
  token: string
  canPublish: boolean
}>

export function OfferDetailActions({ offer, token, canPublish }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function postAction(path: string) {
    setBusy(true)
    setError(null)
    try {
      const base = apiBaseUrl()
      const res = await fetch(`${base}${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error(await res.text())
      router.refresh()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {offer.status === 'draft' && canPublish ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void postAction(`/admin/offers/${offer.id}/publish`)}
            className="rounded bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            Publish
          </button>
        ) : null}
        {offer.status === 'published' && canPublish ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void postAction(`/admin/offers/${offer.id}/archive`)}
            className="rounded border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50"
          >
            Archive
          </button>
        ) : null}
      </div>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </div>
  )
}

export function OfferDetailSummary({ offer }: Readonly<{ offer: AdminOffer }>) {
  return (
    <dl className="grid gap-3 text-sm text-slate-300 sm:grid-cols-2">
      <div>
        <dt className="text-slate-500">Status</dt>
        <dd className="font-medium text-white">{offer.status}</dd>
      </div>
      <div>
        <dt className="text-slate-500">Venue</dt>
        <dd className="font-mono text-xs">{offer.venueId}</dd>
      </div>
      <div>
        <dt className="text-slate-500">Claims used</dt>
        <dd>
          {offer.totalClaimsUsed ?? 0}/{formatLimit(offer.maxTotalClaims)}
        </dd>
      </div>
      <div>
        <dt className="text-slate-500">Budget committed</dt>
        <dd>
          {formatMoneyMinor(offer.budgetCommittedMinor ?? 0, 'RUB')}/
          {offer.budgetTotalMinor != null
            ? formatMoneyMinor(offer.budgetTotalMinor, 'RUB')
            : '∞'}
        </dd>
      </div>
      {offer.description ? (
        <div className="sm:col-span-2">
          <dt className="text-slate-500">Description</dt>
          <dd>{offer.description}</dd>
        </div>
      ) : null}
    </dl>
  )
}

export function OfferTierRulesTable({ offer }: Readonly<{ offer: AdminOffer }>) {
  if (!offer.tierRules?.length) {
    return <p className="text-slate-400">No tier rules.</p>
  }

  return (
    <div className="overflow-x-auto rounded border border-slate-800">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-slate-900 text-slate-400">
          <tr>
            <th className="px-3 py-2">Tier</th>
            <th className="px-3 py-2">Compensation</th>
            <th className="px-3 py-2">Claims</th>
            <th className="px-3 py-2">Tier budget</th>
          </tr>
        </thead>
        <tbody>
          {offer.tierRules.map((r) => (
            <tr key={r.customerTier} className="border-t border-slate-800 text-slate-300">
              <td className="px-3 py-2">T{r.customerTier}</td>
              <td className="px-3 py-2">{formatMoneyMinor(r.compensationMinor, 'RUB')}</td>
              <td className="px-3 py-2">
                {r.claimsUsed}/{formatLimit(r.maxClaims)}
              </td>
              <td className="px-3 py-2">
                {formatMoneyMinor(r.tierBudgetUsed, 'RUB')}/
                {r.maxBudgetMinor != null ? formatMoneyMinor(r.maxBudgetMinor, 'RUB') : '∞'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
