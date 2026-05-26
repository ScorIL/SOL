// audit:exempt CMS platform admin MVP — entity audit timeline for admin CRUD in follow-up

import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import type { Pool } from 'pg'
import type { CmsRoleId } from '@sol/shared'
import { CmsRoleIds } from '@sol/shared'
import type { DashboardLayout } from '@sol/shared'
import { isCmsGrantKey } from '../authz/cms-grants'
import { PG_POOL } from '../tokens'
import { AdminService } from './admin.service'

@Injectable()
export class AdminDataService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(AdminService) private readonly admin: AdminService,
  ) {}

  async listUsers(
    visible: string[],
    opts: { role?: string; dataScope?: string; limit: number; offset: number },
  ) {
    const params: unknown[] = [visible]
    let sql = `
      SELECT id, role, locale, currency, data_scope, created_at
      FROM app_user WHERE data_scope = ANY($1::text[])
    `
    if (opts.role?.trim()) {
      params.push(opts.role.trim())
      sql += ` AND role = $${params.length}`
    }
    if (opts.dataScope?.trim()) {
      params.push(opts.dataScope.trim())
      sql += ` AND data_scope = $${params.length}`
    }
    params.push(opts.limit, opts.offset)
    sql += ` ORDER BY created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`
    const r = await this.pool.query(sql, params)
    return r.rows.map(mapUser)
  }

  async createUser(body: {
    role: string
    locale: string
    currency: string
    dataScope: string
  }) {
    await this.admin.assertLocaleEnabled(body.locale)
    await this.admin.assertCurrencyEnabled(body.currency)
    const r = await this.pool.query(
      `INSERT INTO app_user(role, locale, currency, data_scope)
       VALUES ($1, $2, $3, $4)
       RETURNING id, role, locale, currency, data_scope, created_at`,
      [body.role, body.locale, body.currency, body.dataScope],
    )
    return mapUser(r.rows[0]!)
  }

  async getUser(id: string, visible: string[]) {
    const r = await this.pool.query(
      `SELECT id, role, locale, currency, data_scope, created_at
       FROM app_user WHERE id = $1 AND data_scope = ANY($2::text[])`,
      [id, visible],
    )
    if (r.rows.length === 0) throw new NotFoundException()
    return mapUser(r.rows[0]!)
  }

  async patchUser(
    id: string,
    visible: string[],
    body: { role?: string; locale?: string; currency?: string; dataScope?: string },
  ) {
    const existing = await this.pool.query(
      `SELECT id FROM app_user WHERE id = $1 AND data_scope = ANY($2::text[])`,
      [id, visible],
    )
    if (existing.rows.length === 0) throw new NotFoundException()

    const sets: string[] = []
    const params: unknown[] = [id]
    if (body.role !== undefined) {
      params.push(body.role.trim())
      sets.push(`role = $${params.length}`)
    }
    if (body.locale !== undefined) {
      await this.admin.assertLocaleEnabled(body.locale.trim())
      params.push(body.locale.trim())
      sets.push(`locale = $${params.length}`)
    }
    if (body.currency !== undefined) {
      const currency = body.currency.trim().toUpperCase()
      await this.admin.assertCurrencyEnabled(currency)
      params.push(currency)
      sets.push(`currency = $${params.length}`)
    }
    if (body.dataScope !== undefined) {
      params.push(body.dataScope.trim())
      sets.push(`data_scope = $${params.length}`)
    }
    if (sets.length === 0) throw new BadRequestException('no fields to update')

    const r = await this.pool.query(
      `UPDATE app_user SET ${sets.join(', ')} WHERE id = $1
       RETURNING id, role, locale, currency, data_scope, created_at`,
      params,
    )
    return mapUser(r.rows[0]!)
  }

  async listVenues(visible: string[], limit: number, offset: number) {
    const r = await this.pool.query(
      `SELECT id, owner_user_id, name, timezone, currency, data_scope, created_at
       FROM venue WHERE data_scope = ANY($1::text[])
       ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [visible, limit, offset],
    )
    return r.rows.map(mapVenue)
  }

  async createVenue(body: {
    ownerUserId: string
    name: string
    timezone: string
    currency: string
    dataScope: string
  }) {
    await this.admin.assertUserExists(body.ownerUserId)
    this.admin.assertTimezone(body.timezone)
    await this.admin.assertCurrencyEnabled(body.currency)
    const r = await this.pool.query(
      `INSERT INTO venue(owner_user_id, name, timezone, currency, data_scope)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, owner_user_id, name, timezone, currency, data_scope, created_at`,
      [body.ownerUserId, body.name, body.timezone, body.currency, body.dataScope],
    )
    return mapVenue(r.rows[0]!)
  }

  async getVenue(id: string, visible: string[]) {
    const r = await this.pool.query(
      `SELECT id, owner_user_id, name, timezone, currency, data_scope, created_at
       FROM venue WHERE id = $1 AND data_scope = ANY($2::text[])`,
      [id, visible],
    )
    if (r.rows.length === 0) throw new NotFoundException()
    return mapVenue(r.rows[0]!)
  }

  async patchVenue(
    id: string,
    visible: string[],
    body: {
      ownerUserId?: string
      name?: string
      timezone?: string
      currency?: string
      dataScope?: string
    },
  ) {
    const existing = await this.pool.query(
      `SELECT id FROM venue WHERE id = $1 AND data_scope = ANY($2::text[])`,
      [id, visible],
    )
    if (existing.rows.length === 0) throw new NotFoundException()

    const sets: string[] = []
    const params: unknown[] = [id]
    if (body.ownerUserId !== undefined) {
      await this.admin.assertUserExists(body.ownerUserId.trim())
      params.push(body.ownerUserId.trim())
      sets.push(`owner_user_id = $${params.length}`)
    }
    if (body.name !== undefined) {
      params.push(body.name.trim())
      sets.push(`name = $${params.length}`)
    }
    if (body.timezone !== undefined) {
      this.admin.assertTimezone(body.timezone.trim())
      params.push(body.timezone.trim())
      sets.push(`timezone = $${params.length}`)
    }
    if (body.currency !== undefined) {
      const currency = body.currency.trim().toUpperCase()
      await this.admin.assertCurrencyEnabled(currency)
      params.push(currency)
      sets.push(`currency = $${params.length}`)
    }
    if (body.dataScope !== undefined) {
      params.push(body.dataScope.trim())
      sets.push(`data_scope = $${params.length}`)
    }
    if (sets.length === 0) throw new BadRequestException('no fields to update')

    const r = await this.pool.query(
      `UPDATE venue SET ${sets.join(', ')} WHERE id = $1
       RETURNING id, owner_user_id, name, timezone, currency, data_scope, created_at`,
      params,
    )
    return mapVenue(r.rows[0]!)
  }

  async listOffers(
    visible: string[],
    opts: { venueId?: string; status?: string; limit: number; offset: number },
  ) {
    const params: unknown[] = [visible]
    let sql = `
      SELECT o.id, o.venue_id, o.title, o.status, o.data_scope, o.created_at, o.updated_at
      FROM offer o JOIN venue v ON v.id = o.venue_id
      WHERE o.data_scope = ANY($1::text[]) AND v.data_scope = ANY($1::text[])
    `
    if (opts.venueId?.trim()) {
      params.push(opts.venueId.trim())
      sql += ` AND o.venue_id = $${params.length}`
    }
    if (opts.status?.trim()) {
      params.push(opts.status.trim())
      sql += ` AND o.status = $${params.length}`
    }
    params.push(opts.limit, opts.offset)
    sql += ` ORDER BY o.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`
    const r = await this.pool.query(sql, params)
    return r.rows.map(mapOffer)
  }

  async createOffer(body: { venueId: string; title: string; dataScope: string }) {
    await this.admin.assertVenueExists(body.venueId)
    const r = await this.pool.query(
      `INSERT INTO offer(venue_id, title, status, data_scope)
       VALUES ($1, $2, 'draft', $3)
       RETURNING id, venue_id, title, status, data_scope, created_at, updated_at`,
      [body.venueId, body.title, body.dataScope],
    )
    return mapOffer(r.rows[0]!)
  }

  async getOffer(id: string, visible: string[]) {
    const r = await this.pool.query(
      `SELECT o.id, o.venue_id, o.title, o.status, o.data_scope, o.created_at, o.updated_at
       FROM offer o JOIN venue v ON v.id = o.venue_id
       WHERE o.id = $1 AND o.data_scope = ANY($2::text[]) AND v.data_scope = ANY($2::text[])`,
      [id, visible],
    )
    if (r.rows.length === 0) throw new NotFoundException()
    return mapOffer(r.rows[0]!)
  }

  async patchOffer(
    id: string,
    visible: string[],
    body: { title?: string; dataScope?: string },
  ) {
    const existing = await this.pool.query(
      `SELECT o.id FROM offer o JOIN venue v ON v.id = o.venue_id
       WHERE o.id = $1 AND o.data_scope = ANY($2::text[]) AND v.data_scope = ANY($2::text[])`,
      [id, visible],
    )
    if (existing.rows.length === 0) throw new NotFoundException()

    const sets: string[] = ['updated_at = now()']
    const params: unknown[] = [id]
    if (body.title !== undefined) {
      params.push(body.title.trim())
      sets.push(`title = $${params.length}`)
    }
    if (body.dataScope !== undefined) {
      params.push(body.dataScope.trim())
      sets.push(`data_scope = $${params.length}`)
    }
    if (sets.length === 1) throw new BadRequestException('no fields to update')

    const r = await this.pool.query(
      `UPDATE offer SET ${sets.join(', ')} WHERE id = $1
       RETURNING id, venue_id, title, status, data_scope, created_at, updated_at`,
      params,
    )
    return mapOffer(r.rows[0]!)
  }

  async publishOffer(id: string, visible: string[]) {
    const r = await this.pool.query(
      `UPDATE offer o SET status = 'published', updated_at = now()
       FROM venue v WHERE o.id = $1 AND o.venue_id = v.id
         AND o.data_scope = ANY($2::text[]) AND v.data_scope = ANY($2::text[]) AND o.status = 'draft'
       RETURNING o.id, o.venue_id, o.title, o.status, o.data_scope, o.created_at, o.updated_at`,
      [id, visible],
    )
    if (r.rows.length === 0) throw new NotFoundException('offer not found or not draft')
    return mapOffer(r.rows[0]!)
  }

  async archiveOffer(id: string, visible: string[]) {
    const r = await this.pool.query(
      `UPDATE offer o SET status = 'archived', updated_at = now()
       FROM venue v WHERE o.id = $1 AND o.venue_id = v.id
         AND o.data_scope = ANY($2::text[]) AND v.data_scope = ANY($2::text[])
       RETURNING o.id, o.venue_id, o.title, o.status, o.data_scope, o.created_at, o.updated_at`,
      [id, visible],
    )
    if (r.rows.length === 0) throw new NotFoundException()
    return mapOffer(r.rows[0]!)
  }

  async listLocales() {
    const r = await this.pool.query(
      `SELECT code, name, enabled, created_at FROM locale_catalog ORDER BY code`,
    )
    return r.rows.map(mapLocale)
  }

  async createLocale(body: { code: string; name: string; enabled: boolean }) {
    const r = await this.pool.query(
      `INSERT INTO locale_catalog(code, name, enabled) VALUES ($1, $2, $3)
       RETURNING code, name, enabled, created_at`,
      [body.code, body.name, body.enabled],
    )
    return mapLocale(r.rows[0]!)
  }

  async patchLocale(code: string, body: { name?: string; enabled?: boolean }) {
    if (body.enabled === false) {
      const refs = await this.pool.query<{ n: string }>(
        `SELECT COUNT(*)::text as n FROM app_user WHERE locale = $1`,
        [code],
      )
      if (Number(refs.rows[0]?.n ?? 0) > 0) {
        throw new BadRequestException('locale in use by users')
      }
    }
    const sets: string[] = []
    const params: unknown[] = [code]
    if (body.name !== undefined) {
      params.push(body.name.trim())
      sets.push(`name = $${params.length}`)
    }
    if (body.enabled !== undefined) {
      params.push(body.enabled)
      sets.push(`enabled = $${params.length}`)
    }
    if (sets.length === 0) throw new BadRequestException('no fields to update')
    const r = await this.pool.query(
      `UPDATE locale_catalog SET ${sets.join(', ')} WHERE code = $1
       RETURNING code, name, enabled, created_at`,
      params,
    )
    if (r.rows.length === 0) throw new NotFoundException()
    return mapLocale(r.rows[0]!)
  }

  async listCurrencies() {
    const r = await this.pool.query(
      `SELECT code, name, minor_units, enabled, created_at FROM currency_catalog ORDER BY code`,
    )
    return r.rows.map(mapCurrency)
  }

  async createCurrency(body: {
    code: string
    name: string
    minorUnits: number
    enabled: boolean
  }) {
    const r = await this.pool.query(
      `INSERT INTO currency_catalog(code, name, minor_units, enabled) VALUES ($1, $2, $3, $4)
       RETURNING code, name, minor_units, enabled, created_at`,
      [body.code, body.name, body.minorUnits, body.enabled],
    )
    return mapCurrency(r.rows[0]!)
  }

  async patchCurrency(
    code: string,
    body: { name?: string; minorUnits?: number; enabled?: boolean },
  ) {
    const upper = code.toUpperCase()
    if (body.enabled === false) {
      const refs = await this.pool.query<{ n: string }>(
        `SELECT (
            (SELECT COUNT(*) FROM app_user WHERE currency = $1) +
            (SELECT COUNT(*) FROM venue WHERE currency = $1)
          )::text as n`,
        [upper],
      )
      if (Number(refs.rows[0]?.n ?? 0) > 0) {
        throw new BadRequestException('currency in use')
      }
    }
    const sets: string[] = []
    const params: unknown[] = [upper]
    if (body.name !== undefined) {
      params.push(body.name.trim())
      sets.push(`name = $${params.length}`)
    }
    if (body.minorUnits !== undefined) {
      params.push(body.minorUnits)
      sets.push(`minor_units = $${params.length}`)
    }
    if (body.enabled !== undefined) {
      params.push(body.enabled)
      sets.push(`enabled = $${params.length}`)
    }
    if (sets.length === 0) throw new BadRequestException('no fields to update')
    const r = await this.pool.query(
      `UPDATE currency_catalog SET ${sets.join(', ')} WHERE code = $1
       RETURNING code, name, minor_units, enabled, created_at`,
      params,
    )
    if (r.rows.length === 0) throw new NotFoundException()
    return mapCurrency(r.rows[0]!)
  }

  async loadCmsAccess(userId: string) {
    const access = await this.pool.query<{
      enabled: boolean
      dashboard_layout: unknown
    }>(`SELECT enabled, dashboard_layout FROM cms_user_access WHERE user_id = $1`, [userId])
    if (access.rows.length === 0) throw new NotFoundException('no cms access record')
    const roles = await this.pool.query<{ role_id: string }>(
      `SELECT role_id FROM cms_user_role WHERE user_id = $1 ORDER BY role_id`,
      [userId],
    )
    const overrides = await this.pool.query<{ permission: string; effect: string }>(
      `SELECT permission, effect FROM cms_user_permission WHERE user_id = $1 ORDER BY permission`,
      [userId],
    )
    return {
      userId,
      enabled: access.rows[0]!.enabled,
      roles: roles.rows.map((r) => r.role_id),
      permissionOverrides: overrides.rows.map((o) => ({
        permission: o.permission,
        effect: o.effect,
      })),
      dashboardLayout: access.rows[0]!.dashboard_layout,
    }
  }

  async patchCmsAccess(
    userId: string,
    body: {
      enabled?: boolean
      roles?: string[]
      permissionOverrides?: Readonly<{ permission: string; effect: 'allow' | 'deny' }>[]
    },
  ) {
    await this.pool.query('BEGIN')
    try {
      if (body.enabled !== undefined) {
        await this.pool.query(
          `INSERT INTO cms_user_access(user_id, enabled, updated_at)
           VALUES ($1, $2, now())
           ON CONFLICT (user_id) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()`,
          [userId, body.enabled],
        )
      } else {
        await this.pool.query(
          `INSERT INTO cms_user_access(user_id, enabled, updated_at) VALUES ($1, true, now())
           ON CONFLICT (user_id) DO NOTHING`,
          [userId],
        )
      }
      if (body.roles !== undefined) {
        for (const role of body.roles) {
          if (!CmsRoleIds.includes(role as CmsRoleId)) {
            throw new BadRequestException(`invalid role: ${role}`)
          }
        }
        await this.pool.query(`DELETE FROM cms_user_role WHERE user_id = $1`, [userId])
        for (const roleId of body.roles) {
          await this.pool.query(
            `INSERT INTO cms_user_role(user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [userId, roleId],
          )
        }
      }
      if (body.permissionOverrides !== undefined) {
        await this.pool.query(`DELETE FROM cms_user_permission WHERE user_id = $1`, [userId])
        for (const o of body.permissionOverrides) {
          if (!isCmsGrantKey(o.permission)) {
            throw new BadRequestException(`invalid permission: ${o.permission}`)
          }
          await this.pool.query(
            `INSERT INTO cms_user_permission(user_id, permission, effect) VALUES ($1, $2, $3)`,
            [userId, o.permission, o.effect],
          )
        }
      }
      await this.pool.query('COMMIT')
    } catch (e) {
      await this.pool.query('ROLLBACK')
      throw e
    }
    return this.loadCmsAccess(userId)
  }

  async saveDashboardLayout(userId: string, layout: DashboardLayout) {
    await this.pool.query(
      `UPDATE cms_user_access SET dashboard_layout = $2::jsonb, updated_at = now() WHERE user_id = $1`,
      [userId, JSON.stringify(layout)],
    )
  }
}

function mapUser(row: Record<string, unknown>) {
  return {
    id: row.id,
    role: row.role,
    locale: row.locale,
    currency: row.currency,
    dataScope: row.data_scope,
    createdAt: row.created_at,
  }
}

function mapVenue(row: Record<string, unknown>) {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    name: row.name,
    timezone: row.timezone,
    currency: row.currency,
    dataScope: row.data_scope,
    createdAt: row.created_at,
  }
}

function mapOffer(row: Record<string, unknown>) {
  return {
    id: row.id,
    venueId: row.venue_id,
    title: row.title,
    status: row.status,
    dataScope: row.data_scope,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapLocale(row: Record<string, unknown>) {
  return {
    code: row.code,
    name: row.name,
    enabled: row.enabled,
    createdAt: row.created_at,
  }
}

function mapCurrency(row: Record<string, unknown>) {
  return {
    code: row.code,
    name: row.name,
    minorUnits: row.minor_units,
    enabled: row.enabled,
    createdAt: row.created_at,
  }
}
