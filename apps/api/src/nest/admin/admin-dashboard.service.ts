import { Inject, Injectable } from '@nestjs/common'
import type { Pool } from 'pg'
import type { DashboardLayout, DashboardWidgetId } from '@sol/shared'
import { DashboardWidgetCatalog } from '@sol/shared'
import type { AuthContext } from '../authz/authz.types'
import { AuthorizationService } from '../authz/authorization.service'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { PG_POOL } from '../tokens'

@Injectable()
export class AdminDashboardService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(AuthorizationService) private readonly authz: AuthorizationService,
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
  ) {}

  async listAllowedWidgets(auth: AuthContext) {
    const out = []
    for (const w of DashboardWidgetCatalog) {
      if (await this.authz.canViewDashboardWidget(auth, w.id)) {
        out.push({ id: w.id, label: w.label, category: w.category })
      }
    }
    return out
  }

  async getLayout(userId: string): Promise<DashboardLayout | null> {
    const r = await this.pool.query<{ dashboard_layout: DashboardLayout | null }>(
      `SELECT dashboard_layout FROM cms_user_access WHERE user_id = $1`,
      [userId],
    )
    return r.rows[0]?.dashboard_layout ?? null
  }

  async snapshot(auth: AuthContext, widgetIds?: string[]) {
    const allowed: DashboardWidgetId[] = []
    for (const w of DashboardWidgetCatalog) {
      if (widgetIds && widgetIds.length > 0 && !widgetIds.includes(w.id)) continue
      if (await this.authz.canViewDashboardWidget(auth, w.id)) {
        allowed.push(w.id)
      }
    }

    const visible = this.dataScopePolicy.visibleRowScopes(auth)
    const widgets: Record<string, { value: unknown }> = {}

    for (const id of allowed) {
      widgets[id] = { value: await this.computeWidget(id, visible) }
    }

    return { asOf: new Date().toISOString(), widgets }
  }

  private async computeWidget(id: DashboardWidgetId, visible: string[]) {
    switch (id) {
      case 'users_total': {
        const r = await this.pool.query<{ n: string }>(
          `SELECT COUNT(*)::text as n FROM app_user WHERE data_scope = ANY($1::text[])`,
          [visible],
        )
        return Number(r.rows[0]?.n ?? 0)
      }
      case 'users_by_role': {
        const r = await this.pool.query<{ role: string; n: string }>(
          `SELECT role, COUNT(*)::text as n FROM app_user WHERE data_scope = ANY($1::text[]) GROUP BY role`,
          [visible],
        )
        return Object.fromEntries(r.rows.map((row) => [row.role, Number(row.n)]))
      }
      case 'venues_total': {
        const r = await this.pool.query<{ n: string }>(
          `SELECT COUNT(*)::text as n FROM venue WHERE data_scope = ANY($1::text[])`,
          [visible],
        )
        return Number(r.rows[0]?.n ?? 0)
      }
      case 'offers_by_status': {
        const r = await this.pool.query<{ status: string; n: string }>(
          `
            SELECT o.status, COUNT(*)::text as n
            FROM offer o
            JOIN venue v ON v.id = o.venue_id
            WHERE o.data_scope = ANY($1::text[]) AND v.data_scope = ANY($1::text[])
            GROUP BY o.status
          `,
          [visible],
        )
        return Object.fromEntries(r.rows.map((row) => [row.status, Number(row.n)]))
      }
      case 'orders_by_status': {
        const r = await this.pool.query<{ status: string; n: string }>(
          `SELECT status, COUNT(*)::text as n FROM order_session WHERE data_scope = ANY($1::text[]) GROUP BY status`,
          [visible],
        )
        return Object.fromEntries(r.rows.map((row) => [row.status, Number(row.n)]))
      }
      case 'wallet_entries_24h': {
        const r = await this.pool.query<{ n: string }>(
          `SELECT COUNT(*)::text as n FROM wallet_ledger WHERE created_at > now() - interval '24 hours'`,
        )
        return Number(r.rows[0]?.n ?? 0)
      }
      case 'outbox_pending': {
        const r = await this.pool.query<{ n: string }>(
          `SELECT COUNT(*)::text as n FROM event_outbox WHERE status = 'pending'`,
        )
        return Number(r.rows[0]?.n ?? 0)
      }
      case 'feature_flags_enabled': {
        const r = await this.pool.query<{ n: string }>(
          `SELECT COUNT(*)::text as n FROM feature_flag WHERE enabled = true`,
        )
        return Number(r.rows[0]?.n ?? 0)
      }
      case 'catalog_locales': {
        const r = await this.pool.query<{ n: string }>(
          `SELECT COUNT(*)::text as n FROM locale_catalog WHERE enabled = true`,
        )
        return Number(r.rows[0]?.n ?? 0)
      }
      case 'catalog_currencies': {
        const r = await this.pool.query<{ n: string }>(
          `SELECT COUNT(*)::text as n FROM currency_catalog WHERE enabled = true`,
        )
        return Number(r.rows[0]?.n ?? 0)
      }
      default:
        return null
    }
  }
}
