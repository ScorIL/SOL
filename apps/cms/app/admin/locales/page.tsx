import { DataTable, PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

export default async function LocalesPage() {
  const token = await getJwtFromCookie()
  const rows = await apiFetch<Record<string, unknown>[]>('/admin/locales', { token: token! })

  return (
    <div>
      <PageHeader title="Locales" />
      <DataTable
        columns={[
          { key: 'code', label: 'Code' },
          { key: 'name', label: 'Name' },
          { key: 'enabled', label: 'Enabled' },
        ]}
        rows={rows}
      />
    </div>
  )
}
