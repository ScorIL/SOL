'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

type WidgetMeta = { id: string; label: string; category: string }

export default function CustomizeDashboardPage() {
  const router = useRouter()
  const [widgets, setWidgets] = useState<WidgetMeta[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      const [wRes, lRes] = await Promise.all([
        fetch('/api/proxy/admin/dashboard/widgets'),
        fetch('/api/proxy/admin/dashboard/layout'),
      ])
      const w = (await wRes.json()) as WidgetMeta[]
      const layout = (await lRes.json()) as { layout: { widgetIds: string[] } | null }
      setWidgets(w)
      setSelected(layout.layout?.widgetIds?.length ? layout.layout.widgetIds : w.map((x) => x.id))
    })()
  }, [])

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  async function save() {
    setStatus('Saving…')
    const res = await fetch('/api/proxy/admin/dashboard/layout', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ layout: { widgetIds: selected } }),
    })
    if (!res.ok) {
      setStatus('Failed to save')
      return
    }
    setStatus('Saved')
    router.push('/admin')
    router.refresh()
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">Customize dashboard</h1>
      <ul className="space-y-2">
        {widgets.map((w) => (
          <li key={w.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={selected.includes(w.id)}
              onChange={() => toggle(w.id)}
            />
            <span>{w.label}</span>
            <span className="text-xs text-slate-500">({w.category})</span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => void save()}
        className="mt-6 rounded bg-indigo-600 px-4 py-2 text-sm"
      >
        Save layout
      </button>
      {status ? <p className="mt-2 text-sm text-slate-400">{status}</p> : null}
    </div>
  )
}
