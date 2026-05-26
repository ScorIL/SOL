import Link from 'next/link'
import { DashboardGrid } from '@/components/dashboard/DashboardGrid'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

type Snapshot = {
  asOf: string
  widgets: Record<string, { value: unknown }>
}

type WidgetMeta = { id: string; label: string; category: string }

export default async function DashboardPage() {
  const token = await getJwtFromCookie()
  const [snapshot, widgets] = await Promise.all([
    apiFetch<Snapshot>('/admin/dashboard/snapshot', { token: token! }),
    apiFetch<WidgetMeta[]>('/admin/dashboard/widgets', { token: token! }),
  ])

  const labels = Object.fromEntries(widgets.map((w) => [w.id, w.label]))

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-slate-400">As of {new Date(snapshot.asOf).toLocaleString()}</p>
        </div>
        <Link
          href="/admin/dashboard/customize"
          className="rounded border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800"
        >
          Customize
        </Link>
      </div>
      <DashboardGrid snapshot={snapshot} labels={labels} />
    </div>
  )
}
