import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { AdminCapabilities, AdminUser, AdminVenue, VenueStaffAssignment } from '@sol/shared'

import { VenueCard } from '@/components/admin/VenueCard'
import { MintJwtPanel } from '@/components/admin/MintJwtPanel'
import { PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

export default async function VenueDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const token = await getJwtFromCookie()
  const caps = await apiFetch<AdminCapabilities>('/admin/me/capabilities', { token: token! })

  let venue: AdminVenue
  try {
    venue = await apiFetch<AdminVenue>(`/admin/venues/${encodeURIComponent(id)}`, { token: token! })
  } catch {
    notFound()
  }

  const { staff } = await apiFetch<{ staff: VenueStaffAssignment[] }>(
    `/admin/venues/${encodeURIComponent(id)}/staff`,
    { token: token! },
  )

  let owner: AdminUser | null = null
  try {
    owner = await apiFetch<AdminUser>(`/admin/users/${encodeURIComponent(venue.ownerUserId)}`, {
      token: token!,
    })
  } catch {
    owner = null
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Venue"
        action={
          <Link href="/admin/venues" className="text-sm text-sky-400 hover:underline">
            ← Venues
          </Link>
        }
      />

      <VenueCard venue={venue} owner={owner} />

      <section>
        <h3 className="mb-2 text-lg font-medium text-white">Owner</h3>
        {owner ? (
          <div className="space-y-3">
            <dl className="grid gap-1 text-sm text-slate-300 sm:grid-cols-2">
              <div>
                <span className="text-slate-500">Role </span>
                {owner.role}
              </div>
              <div>
                <span className="text-slate-500">Locale </span>
                {owner.locale}
              </div>
              <div className="font-mono text-xs">{owner.id}</div>
            </dl>
            {caps.jwtMint ? (
              <MintJwtPanel
                userId={owner.id}
                defaultRole={owner.role}
                defaultDataScope={owner.dataScope}
                label="Mint JWT for owner (venue / client apps)"
              />
            ) : null}
          </div>
        ) : (
          <p className="text-slate-400">Owner user not visible in this data scope.</p>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-lg font-medium text-white">Assigned staff</h3>
          <Link
            href={`/admin/venues/${id}/audit`}
            className="text-sm text-sky-400 hover:underline"
          >
            Audit timeline
          </Link>
        </div>
        {staff.length === 0 ? (
          <p className="text-slate-400">No venue_staff_assignment rows for this venue.</p>
        ) : (
          <ul className="space-y-4">
            {staff.map((row) => (
              <li
                key={row.id}
                className="rounded border border-slate-800 bg-slate-900/30 p-4 text-sm text-slate-300"
              >
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    <span className="text-slate-500">Venue role </span>
                    {row.venueRole}
                  </span>
                  <span>
                    <span className="text-slate-500">App role </span>
                    {row.userRole}
                  </span>
                  <span className="font-mono text-xs text-slate-500">{row.userId}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {new Date(row.activeFrom).toLocaleString()}
                  {row.activeTo ? ` → ${new Date(row.activeTo).toLocaleString()}` : ' → open-ended'}
                </div>
                {caps.jwtMint ? (
                  <div className="mt-3">
                    <MintJwtPanel
                      userId={row.userId}
                      defaultRole={row.userRole}
                      defaultDataScope={row.dataScope}
                      label={`Mint JWT for ${row.venueRole}`}
                    />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
