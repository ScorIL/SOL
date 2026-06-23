'use client'

import { useState } from 'react'

import { apiBaseUrl } from '@/lib/api'

export type TierRuleDraft = Readonly<{
  customerTier: string
  compensationMinor: string
  maxClaims: string
  maxBudgetMinor: string
}>

export const DEFAULT_TIER_RULES: TierRuleDraft[] = [
  { customerTier: '5', compensationMinor: '5000', maxClaims: '5', maxBudgetMinor: '' },
  { customerTier: '4', compensationMinor: '6000', maxClaims: '5', maxBudgetMinor: '' },
  { customerTier: '1', compensationMinor: '10000', maxClaims: '3', maxBudgetMinor: '' },
]

type Props = Readonly<{
  rules: TierRuleDraft[]
  onChange: (rules: TierRuleDraft[]) => void
}>

function parseOptionalInt(raw: string): number | null {
  const t = raw.trim()
  if (!t) return null
  const n = Number.parseInt(t, 10)
  return Number.isFinite(n) ? n : null
}

export function parseTierRulesFromDraft(rules: TierRuleDraft[]) {
  return rules.map((r) => ({
    customerTier: Number.parseInt(r.customerTier, 10),
    compensationMinor: Number.parseInt(r.compensationMinor, 10),
    maxClaims: parseOptionalInt(r.maxClaims),
    maxBudgetMinor: parseOptionalInt(r.maxBudgetMinor),
  }))
}

export function OfferTierRulesEditor({ rules, onChange }: Props) {
  function updateRow(index: number, patch: Partial<TierRuleDraft>) {
    onChange(rules.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  function addRow() {
    onChange([
      ...rules,
      { customerTier: '1', compensationMinor: '1000', maxClaims: '', maxBudgetMinor: '' },
    ])
  }

  function removeRow(index: number) {
    onChange(rules.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-slate-300">Tier rules</h4>
        <button
          type="button"
          onClick={addRow}
          className="text-sm text-sky-400 hover:underline"
        >
          + Add tier
        </button>
      </div>
      {rules.map((rule, index) => (
        <div
          key={index}
          className="grid gap-2 rounded border border-slate-800 bg-slate-900/40 p-3 sm:grid-cols-5"
        >
          <label className="text-xs text-slate-400">
            Tier
            <input
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-white"
              value={rule.customerTier}
              onChange={(e) => updateRow(index, { customerTier: e.target.value })}
            />
          </label>
          <label className="text-xs text-slate-400">
            Compensation (minor)
            <input
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-white"
              value={rule.compensationMinor}
              onChange={(e) => updateRow(index, { compensationMinor: e.target.value })}
            />
          </label>
          <label className="text-xs text-slate-400">
            Max claims (∞ if empty)
            <input
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-white"
              value={rule.maxClaims}
              onChange={(e) => updateRow(index, { maxClaims: e.target.value })}
            />
          </label>
          <label className="text-xs text-slate-400">
            Max budget minor (∞ if empty)
            <input
              className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-white"
              value={rule.maxBudgetMinor}
              onChange={(e) => updateRow(index, { maxBudgetMinor: e.target.value })}
            />
          </label>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => removeRow(index)}
              className="text-sm text-red-400 hover:underline"
              disabled={rules.length <= 1}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

export function OfferCreateForm({
  venues,
  token,
}: Readonly<{
  venues: ReadonlyArray<{ id: string; name: string }>
  token: string
}>) {
  const [venueId, setVenueId] = useState(venues[0]?.id ?? '')
  const [title, setTitle] = useState('Tier slots promo')
  const [description, setDescription] = useState('Created from CMS admin')
  const [dataScope, setDataScope] = useState('dev')
  const [budgetTotalMinor, setBudgetTotalMinor] = useState('30000')
  const [maxTotalClaims, setMaxTotalClaims] = useState('')
  const [rules, setRules] = useState(DEFAULT_TIER_RULES)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const tierRules = parseTierRulesFromDraft(rules)
      const res = await fetch(`${apiBaseUrl()}/admin/offers`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          venueId,
          title,
          description,
          dataScope,
          budgetTotalMinor: budgetTotalMinor.trim() ? Number.parseInt(budgetTotalMinor, 10) : null,
          maxTotalClaims: maxTotalClaims.trim() ? Number.parseInt(maxTotalClaims, 10) : null,
          tierRules,
        }),
      })
      if (!res.ok) throw new Error(await res.text())
      const offer = (await res.json()) as { id: string }
      window.location.href = `/admin/offers/${offer.id}`
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-4">
      <label className="block text-sm text-slate-300">
        Venue
        <select
          className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          value={venueId}
          onChange={(e) => setVenueId(e.target.value)}
        >
          {venues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm text-slate-300">
        Title
        <input
          className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </label>
      <label className="block text-sm text-slate-300">
        Description
        <textarea
          className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-white"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-sm text-slate-300">
          Data scope
          <select
            className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            value={dataScope}
            onChange={(e) => setDataScope(e.target.value)}
          >
            <option value="dev">dev</option>
            <option value="qa">qa</option>
            <option value="real">real</option>
          </select>
        </label>
        <label className="block text-sm text-slate-300">
          Offer budget minor (∞ if empty)
          <input
            className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            value={budgetTotalMinor}
            onChange={(e) => setBudgetTotalMinor(e.target.value)}
          />
        </label>
        <label className="block text-sm text-slate-300">
          Max total claims (∞ if empty)
          <input
            className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            value={maxTotalClaims}
            onChange={(e) => setMaxTotalClaims(e.target.value)}
          />
        </label>
      </div>

      <OfferTierRulesEditor rules={rules} onChange={setRules} />

      <button
        type="submit"
        disabled={busy || !venueId}
        className="rounded bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-500 disabled:opacity-50"
      >
        {busy ? 'Creating…' : 'Create draft offer'}
      </button>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </form>
  )
}
