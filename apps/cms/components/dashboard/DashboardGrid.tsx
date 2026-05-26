function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'object') return JSON.stringify(value, null, 0)
  return String(value)
}

export function DashboardGrid({
  snapshot,
  labels,
}: {
  snapshot: { widgets: Record<string, { value: unknown }> }
  labels: Record<string, string>
}) {
  const entries = Object.entries(snapshot.widgets)
  if (entries.length === 0) {
    return <p className="text-slate-400">No widgets available for your role.</p>
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map(([id, { value }]) => (
        <div key={id} className="rounded-lg border border-slate-800 bg-slate-900/80 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">{labels[id] ?? id}</p>
          <p className="mt-2 break-all font-mono text-lg">{formatValue(value)}</p>
        </div>
      ))}
    </div>
  )
}
