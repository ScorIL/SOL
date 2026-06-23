'use client'

import { useState } from 'react'
import type { MintJwtResponse } from '@sol/shared'

const ROLES = ['customer', 'venue_owner', 'venue_staff', 'moderator'] as const
const SCOPES = ['real', 'qa', 'dev'] as const

type Props = Readonly<{
  userId: string
  defaultRole: string
  defaultDataScope: string
  label?: string
}>

export function MintJwtPanel({ userId, defaultRole, defaultDataScope, label }: Props) {
  const [role, setRole] = useState(defaultRole)
  const [dataScope, setDataScope] = useState(defaultDataScope)
  const [result, setResult] = useState<MintJwtResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function mint() {
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetch(`/api/proxy/users/${encodeURIComponent(userId)}/mint-jwt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, dataScope }),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(text || `HTTP ${res.status}`)
      setResult(JSON.parse(text) as MintJwtResponse)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function copyToken() {
    if (!result?.token) return
    await navigator.clipboard.writeText(result.token)
  }

  return (
    <div className="rounded border border-slate-800 bg-slate-950/50 p-3 text-sm">
      <div className="mb-2 font-medium text-slate-200">{label ?? 'Mint app JWT'}</div>
      <div className="flex flex-wrap gap-2">
        <label className="flex items-center gap-1 text-slate-400">
          Role
          <select
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1 text-slate-400">
          Scope
          <select
            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200"
            value={dataScope}
            onChange={(e) => setDataScope(e.target.value)}
          >
            {SCOPES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={busy}
          onClick={() => void mint()}
          className="rounded bg-sky-600 px-3 py-1 text-white hover:bg-sky-500 disabled:opacity-50"
        >
          {busy ? 'Minting…' : 'Mint JWT'}
        </button>
      </div>
      {error ? <p className="mt-2 text-red-400">{error}</p> : null}
      {result ? (
        <div className="mt-2 space-y-1">
          <p className="text-xs text-slate-500">Expires in {result.expiresIn}</p>
          <textarea
            readOnly
            className="w-full rounded border border-slate-700 bg-slate-900 p-2 font-mono text-xs text-slate-300"
            rows={4}
            value={result.token}
          />
          <button
            type="button"
            onClick={() => void copyToken()}
            className="text-sky-400 hover:underline"
          >
            Copy to clipboard
          </button>
        </div>
      ) : null}
    </div>
  )
}
