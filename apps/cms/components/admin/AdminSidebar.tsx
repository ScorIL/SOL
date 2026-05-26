import Link from 'next/link'
import type { AdminCapabilities } from '@sol/shared'
import { SignOutButton } from './SignOutButton'

type NavItem = { href: string; label: string; show: boolean }

export function buildNav(caps: AdminCapabilities): NavItem[] {
  return [
    { href: '/admin', label: 'Dashboard', show: caps.dashboard },
    { href: '/admin/users', label: 'Users', show: caps.users.list },
    { href: '/admin/venues', label: 'Venues', show: caps.venues.list },
    { href: '/admin/offers', label: 'Offers', show: caps.offers.list },
    { href: '/admin/locales', label: 'Locales', show: caps.catalogs.list },
    { href: '/admin/currencies', label: 'Currencies', show: caps.catalogs.list },
    { href: '/admin/cms-access', label: 'CMS access', show: caps.cmsAccessManage },
  ]
}

export function AdminSidebar({ caps }: { caps: AdminCapabilities }) {
  const items = buildNav(caps).filter((i) => i.show)
  return (
    <aside className="w-56 shrink-0 border-r border-slate-800 bg-slate-900/50 p-4">
      <div className="mb-6 text-lg font-semibold">SOL CMS</div>
      <nav className="flex flex-col gap-1">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="mt-8">
        <SignOutButton />
      </div>
    </aside>
  )
}
