import Link from 'next/link'
import { PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'

type AuditEvent = {
  id: string
  occurredAt: string
  traceId: string
  action: string
  summary: string | null
  actor: { userId: string; role: string } | null
  origin: string
  changes: { field: string; before: unknown; after: unknown; op?: string }[]
}

export async function EntityAuditTimeline(props: {
  title: string
  entityType: string
  entityId: string
  backHref: string
  backLabel: string
  token: string
}) {
  const { events } = await apiFetch<{ events: AuditEvent[] }>(
    `/admin/audit?entityType=${encodeURIComponent(props.entityType)}&entityId=${encodeURIComponent(props.entityId)}&limit=50`,
    { token: props.token },
  )

  console.log('events',events)

  return (
    <div>
      <PageHeader
        title={props.title}
        action={
          <Link href={props.backHref} className="text-sm text-sky-400 hover:underline">
            ← {props.backLabel}
          </Link>
        }
      />
      <p className="mb-4 font-mono text-xs text-slate-400">{props.entityId}</p>
      {events.length === 0 ? (
        <p className="text-slate-400">No audit events.</p>
      ) : (
        <ul className="space-y-4">
          {events.map((e) => (
            <li key={e.id} className="rounded border border-slate-800 bg-slate-900/40 p-4 text-sm">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-300">
                <span>{new Date(e.occurredAt).toLocaleString()}</span>
                <span className="font-mono text-xs text-sky-400">{e.action}</span>
                <span className="font-mono text-xs text-slate-500" title="traceId">
                  {e.traceId}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {e.actor ? `${e.actor.role} (${e.actor.userId})` : '—'} · {e.origin}
              </div>
              {e.summary ? <p className="mt-2 text-slate-400">{e.summary}</p> : null}
              {e.changes.length > 0 ? (
                <ul className="mt-2 space-y-1 font-mono text-xs text-slate-400">
                  {e.changes.map((c) => (
                    <li key={c.field}>
                      {c.field}: {JSON.stringify(c.before)} → {JSON.stringify(c.after)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
