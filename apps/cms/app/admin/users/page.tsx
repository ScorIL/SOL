import Link from 'next/link'
import { DataTable, PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

export default async function UsersPage() {
  const token = await getJwtFromCookie()
  const users = await apiFetch<Record<string, unknown>[]>('/admin/users?limit=50', { token: token! })

  return (
    <div>
      <PageHeader title="Users" />
      <DataTable
        columns={[
          { key: 'id', label: 'ID' },
          { key: 'role', label: 'Role' },
          { key: 'locale', label: 'Locale' },
          { key: 'currency', label: 'Currency' },
          { key: 'dataScope', label: 'Scope' },
          { key: 'audit', label: 'Audit' },
        ]}
        rows={users.map((u) => ({
          ...u,
          audit: (
            <Link
              href={`/admin/users/${String(u.id)}/audit`}
              className="text-sky-400 hover:underline"
            >
              timeline
            </Link>
          ),
        }))}
      />
    </div>
  )
}
