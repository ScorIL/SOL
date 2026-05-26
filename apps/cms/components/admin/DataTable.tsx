import { isValidElement, type ReactNode } from 'react'

export function PageHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex items-center justify-between">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {action}
    </div>
  )
}

export function DataTable({
  columns,
  rows,
}: {
  columns: { key: string; label: string }[]
  rows: Record<string, unknown>[]
}) {
  if (rows.length === 0) {
    return <p className="text-slate-400">No rows.</p>
  }
  return (
    <div className="overflow-x-auto rounded border border-slate-800">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-slate-900 text-slate-400">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className="px-3 py-2 font-medium">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t border-slate-800">
              {columns.map((c) => (
                <td key={c.key} className="px-3 py-2 font-mono text-xs">
                  {formatCell(row[c.key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function formatCell(v: unknown): ReactNode {
  if (v === null || v === undefined) return '—'
  if (isValidElement(v)) return v
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}
