'use client'

import { CmsRoleIds } from '@sol/shared'
import { useState } from 'react'

export default function CmsAccessPage() {
  const [userId, setUserId] = useState('')
  const [roles, setRoles] = useState<string[]>(['reader'])
  const [message, setMessage] = useState<string | null>(null)

  async function grant() {
    setMessage('Saving…')
    const res = await fetch(`/api/proxy/admin/cms-access/${userId.trim()}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true, roles }),
    })
    if (!res.ok) {
      setMessage(await res.text())
      return
    }
    setMessage('CMS access updated')
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">CMS access</h1>
      <p className="mb-4 text-sm text-slate-400">Grant CMS roles to an existing app_user by UUID.</p>
      <div className="max-w-md space-y-3">
        <input
          className="w-full rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
          placeholder="User UUID"
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
        />
        <div className="space-y-1">
          {CmsRoleIds.map((role) => (
            <label key={role} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={roles.includes(role)}
                onChange={(e) => {
                  setRoles((prev) =>
                    e.target.checked ? [...prev, role] : prev.filter((r) => r !== role),
                  )
                }}
              />
              {role}
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void grant()}
          className="rounded bg-indigo-600 px-4 py-2 text-sm"
        >
          Save access
        </button>
        {message ? <p className="text-sm text-slate-400">{message}</p> : null}
      </div>
    </div>
  )
}
