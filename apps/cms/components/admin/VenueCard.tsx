import Link from 'next/link'
import type { AdminUser, AdminVenue } from '@sol/shared'

export function VenueCard({ venue, owner }: { venue: AdminVenue; owner: AdminUser | null }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/40 p-5">
      <h2 className="text-xl font-semibold text-white">{venue.name}</h2>
      <dl className="mt-4 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">ID</dt>
          <dd className="font-mono text-xs">{venue.id}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Timezone</dt>
          <dd>{venue.timezone}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Currency</dt>
          <dd>{venue.currency}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Data scope</dt>
          <dd>{venue.dataScope}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Created</dt>
          <dd>{new Date(venue.createdAt).toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Owner</dt>
          <dd>
            {owner ? (
              <Link href={`/admin/users`} className="text-sky-400 hover:underline">
                {owner.role} · {owner.id}
              </Link>
            ) : (
              <span className="font-mono text-xs">{venue.ownerUserId}</span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}
