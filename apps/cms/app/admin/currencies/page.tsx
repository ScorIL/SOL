import { DataTable, PageHeader } from '@/components/admin/DataTable'
import { apiFetch } from '@/lib/api'
import { getJwtFromCookie } from '@/lib/auth'

export default async function CurrenciesPage() {
  const token = await getJwtFromCookie()
  const rows = await apiFetch<Record<string, unknown>[]>('/admin/currencies', { token: token! })

  return (
    <div>
      <PageHeader title="Currencies" />
      <DataTable
        columns={[
          { key: 'code', label: 'Code' },
          { key: 'name', label: 'Name' },
          { key: 'minorUnits', label: 'Minor units' },
          { key: 'enabled', label: 'Enabled' },
        ]}
        rows={rows}
      />
    </div>
  )
}
