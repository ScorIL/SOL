import { redirect } from 'next/navigation'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { apiFetch, type AdminCapabilities } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

async function loadCapabilities(token: string): Promise<AdminCapabilities> {
  return apiFetch<AdminCapabilities>('/admin/me/capabilities', { token })
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const token = await getJwtFromCookie()
  if (!token) redirect('/login')

  let caps: AdminCapabilities
  try {
    caps = await loadCapabilities(token)
  } catch {
    redirect('/login')
  }

  if (!caps.cmsAccess) redirect('/login')

  return (
    <div className="flex min-h-screen">
      <AdminSidebar caps={caps} />
      <main className="flex-1 p-6">{children}</main>
    </div>
  )
}
