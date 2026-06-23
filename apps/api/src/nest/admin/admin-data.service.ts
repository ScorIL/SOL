import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import type { Pool, PoolClient } from 'pg'
import type { CmsRoleId } from '@sol/shared'
import { CmsRoleIds } from '@sol/shared'
import type { DashboardLayout } from '@sol/shared'
import { AuditAction } from '../audit/audit.actions'
import { AuditService } from '../audit/audit.service'
import { isCmsGrantKey } from '../authz/cms-grants'
import { DomainTxService } from '../domain/domain-tx.service'
import { PG_POOL } from '../tokens'
import { AdminService } from './admin.service'
import { insertTierRules, listTierRulesWithUsage } from '../offer/offer-tier.repository'
import {
  parseOptionalOfferLimit,
  parseTierRules,
  type OfferTierRuleInput,
} from '../offer/offer-tier-rules'

@Injectable()
export class AdminDataService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(AdminService) private readonly admin: AdminService,
    @Inject(DomainTxService) private readonly domainTx: DomainTxService,
    @Inject(AuditService) private readonly audit: AuditService,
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
    return this.domainTx.run(async (client) => {
      const user = await insertUser(client, body)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.AppUserCreated,
        entityType: 'app_user',
        entityId: String(user.id),
        before: null,
        after: user,
      })
      return user
    })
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
    if (body.locale !== undefined) await this.admin.assertLocaleEnabled(body.locale.trim())
    if (body.currency !== undefined) {
      await this.admin.assertCurrencyEnabled(body.currency.trim().toUpperCase())
    }

    return this.domainTx.run(async (client) => {
      const before = await loadUser(client, id, visible)
      const sets: string[] = []
      const params: unknown[] = [id]
      if (body.role !== undefined) {
        params.push(body.role.trim())
        sets.push(`role = $${params.length}`)
      }
      if (body.locale !== undefined) {
        params.push(body.locale.trim())
        sets.push(`locale = $${params.length}`)
      }
      if (body.currency !== undefined) {
        params.push(body.currency.trim().toUpperCase())
        sets.push(`currency = $${params.length}`)
      }
      if (body.dataScope !== undefined) {
        params.push(body.dataScope.trim())
        sets.push(`data_scope = $${params.length}`)
      }
      if (sets.length === 0) throw new BadRequestException('no fields to update')

      const r = await client.query(
        `UPDATE app_user SET ${sets.join(', ')} WHERE id = $1
         RETURNING id, role, locale, currency, data_scope, created_at`,
        params,
      )
      const after = mapUser(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.AppUserUpdated,
        entityType: 'app_user',
        entityId: id,
        before,
        after,
      })
      return after
    })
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
    return this.domainTx.run(async (client) => {
      const r = await client.query(
        `INSERT INTO venue(owner_user_id, name, timezone, currency, data_scope)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, owner_user_id, name, timezone, currency, data_scope, created_at`,
        [body.ownerUserId, body.name, body.timezone, body.currency, body.dataScope],
      )
      const venue = mapVenue(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.VenueCreated,
        entityType: 'venue',
        entityId: String(venue.id),
        before: null,
        after: venue,
      })
      return venue
    })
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

  async listVenueStaff(venueId: string, visible: string[]) {
    await this.getVenue(venueId, visible)
    const r = await this.pool.query(
      `
        SELECT a.id, a.user_id, a.venue_id, a.role AS venue_role,
               a.active_from, a.active_to,
               u.role AS user_role, u.locale, u.currency, u.data_scope
        FROM venue_staff_assignment a
        JOIN app_user u ON u.id = a.user_id
        JOIN venue v ON v.id = a.venue_id
        WHERE a.venue_id = $1 AND v.data_scope = ANY($2::text[])
        ORDER BY a.active_from DESC
      `,
      [venueId, visible],
    )
    return r.rows.map(mapVenueStaff)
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
    if (body.ownerUserId !== undefined) await this.admin.assertUserExists(body.ownerUserId.trim())
    if (body.timezone !== undefined) this.admin.assertTimezone(body.timezone.trim())
    if (body.currency !== undefined) {
      await this.admin.assertCurrencyEnabled(body.currency.trim().toUpperCase())
    }

    return this.domainTx.run(async (client) => {
      const before = await loadVenue(client, id, visible)
      const sets: string[] = []
      const params: unknown[] = [id]
      if (body.ownerUserId !== undefined) {
        params.push(body.ownerUserId.trim())
        sets.push(`owner_user_id = $${params.length}`)
      }
      if (body.name !== undefined) {
        params.push(body.name.trim())
        sets.push(`name = $${params.length}`)
      }
      if (body.timezone !== undefined) {
        params.push(body.timezone.trim())
        sets.push(`timezone = $${params.length}`)
      }
      if (body.currency !== undefined) {
        params.push(body.currency.trim().toUpperCase())
        sets.push(`currency = $${params.length}`)
      }
      if (body.dataScope !== undefined) {
        params.push(body.dataScope.trim())
        sets.push(`data_scope = $${params.length}`)
      }
      if (sets.length === 0) throw new BadRequestException('no fields to update')

      const r = await client.query(
        `UPDATE venue SET ${sets.join(', ')} WHERE id = $1
         RETURNING id, owner_user_id, name, timezone, currency, data_scope, created_at`,
        params,
      )
      const after = mapVenue(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.VenueUpdated,
        entityType: 'venue',
        entityId: id,
        before,
        after,
      })
      return after
    })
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

  async createOffer(body: {
    venueId: string
    title: string
    dataScope: string
    description?: string
    budgetTotalMinor?: number | null
    maxTotalClaims?: number | null
    tierRules?: OfferTierRuleInput[]
  }) {
    await this.admin.assertVenueExists(body.venueId)
    const tierRules = body.tierRules ?? []
    if (tierRules.length === 0) {
      throw new BadRequestException('tierRules required')
    }
    let budgetTotal: number | null = null
    if (body.budgetTotalMinor !== undefined && body.budgetTotalMinor !== null) {
      budgetTotal = body.budgetTotalMinor
    }
    const maxTotalClaims = body.maxTotalClaims ?? null

    return this.domainTx.run(async (client) => {
      const r = await client.query(
        `INSERT INTO offer(
           venue_id, title, description, status, data_scope,
           budget_total_minor, budget_committed_minor, max_total_claims
         )
         VALUES ($1, $2, $3, 'draft', $4, $5, 0, $6)
         RETURNING id, venue_id, title, status, data_scope, created_at, updated_at`,
        [
          body.venueId,
          body.title,
          body.description?.trim() || null,
          body.dataScope,
          budgetTotal,
          maxTotalClaims,
        ],
      )
      const offer = mapOffer(r.rows[0]!)
      await insertTierRules(client, String(offer.id), tierRules)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.OfferCreated,
        entityType: 'offer',
        entityId: String(offer.id),
        before: null,
        after: offer,
      })
      return offer
    })
  }

  async getOffer(id: string, visible: string[]) {
    const r = await this.pool.query(
      `SELECT o.id, o.venue_id, o.title, o.description, o.status, o.data_scope,
              o.budget_total_minor, o.budget_committed_minor, o.max_total_claims,
              o.created_at, o.updated_at
       FROM offer o JOIN venue v ON v.id = o.venue_id
       WHERE o.id = $1 AND o.data_scope = ANY($2::text[]) AND v.data_scope = ANY($2::text[])`,
      [id, visible],
    )
    if (r.rows.length === 0) throw new NotFoundException()
    const row = r.rows[0]!
    const tierRules = await listTierRulesWithUsage(this.pool, id)
    const totalRes = await this.pool.query<{ n: string }>(
      `SELECT COUNT(*)::text AS n FROM offer_claim
       WHERE offer_id = $1 AND status IN ('claimed', 'activated')`,
      [id],
    )
    return mapOfferDetail(row, tierRules, Number(totalRes.rows[0]?.n ?? 0))
  }

  async patchOffer(
    id: string,
    visible: string[],
    body: { title?: string; dataScope?: string },
  ) {
    return this.domainTx.run(async (client) => {
      const before = await loadOffer(client, id, visible)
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

      const r = await client.query(
        `UPDATE offer SET ${sets.join(', ')} WHERE id = $1
         RETURNING id, venue_id, title, status, data_scope, created_at, updated_at`,
        params,
      )
      const after = mapOffer(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.OfferUpdated,
        entityType: 'offer',
        entityId: id,
        before,
        after,
      })
      return after
    })
  }

  async publishOffer(id: string, visible: string[]) {
    return this.domainTx.run(async (client) => {
      const before = await loadOffer(client, id, visible)
      if (before.status !== 'draft') throw new NotFoundException('offer not found or not draft')
      const rules = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n FROM offer_tier_rule WHERE offer_id = $1`,
        [id],
      )
      if (Number(rules.rows[0]?.n ?? 0) === 0) {
        throw new BadRequestException('offer must have at least one tier rule before publish')
      }
      const r = await client.query(
        `UPDATE offer o SET status = 'published', updated_at = now()
         FROM venue v WHERE o.id = $1 AND o.venue_id = v.id
           AND o.data_scope = ANY($2::text[]) AND v.data_scope = ANY($2::text[]) AND o.status = 'draft'
         RETURNING o.id, o.venue_id, o.title, o.status, o.data_scope, o.created_at, o.updated_at`,
        [id, visible],
      )
      if (r.rows.length === 0) throw new NotFoundException('offer not found or not draft')
      const after = mapOffer(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.OfferPublished,
        entityType: 'offer',
        entityId: id,
        before,
        after,
      })
      return after
    })
  }

  async archiveOffer(id: string, visible: string[]) {
    return this.domainTx.run(async (client) => {
      const before = await loadOffer(client, id, visible)
      const r = await client.query(
        `UPDATE offer o SET status = 'archived', updated_at = now()
         FROM venue v WHERE o.id = $1 AND o.venue_id = v.id
           AND o.data_scope = ANY($2::text[]) AND v.data_scope = ANY($2::text[])
         RETURNING o.id, o.venue_id, o.title, o.status, o.data_scope, o.created_at, o.updated_at`,
        [id, visible],
      )
      if (r.rows.length === 0) throw new NotFoundException()
      const after = mapOffer(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.OfferArchived,
        entityType: 'offer',
        entityId: id,
        before,
        after,
      })
      return after
    })
  }

  async listLocales() {
    const r = await this.pool.query(
      `SELECT code, name, enabled, created_at FROM locale_catalog ORDER BY code`,
    )
    return r.rows.map(mapLocale)
  }

  async createLocale(body: { code: string; name: string; enabled: boolean }) {
    return this.domainTx.run(async (client) => {
      const r = await client.query(
        `INSERT INTO locale_catalog(code, name, enabled) VALUES ($1, $2, $3)
         RETURNING code, name, enabled, created_at`,
        [body.code, body.name, body.enabled],
      )
      const locale = mapLocale(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.LocaleCatalogCreated,
        entityType: 'locale_catalog',
        entityId: String(locale.code),
        before: null,
        after: locale,
      })
      return locale
    })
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
    return this.domainTx.run(async (client) => {
      const before = await loadLocale(client, code)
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
      const r = await client.query(
        `UPDATE locale_catalog SET ${sets.join(', ')} WHERE code = $1
         RETURNING code, name, enabled, created_at`,
        params,
      )
      if (r.rows.length === 0) throw new NotFoundException()
      const after = mapLocale(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.LocaleCatalogUpdated,
        entityType: 'locale_catalog',
        entityId: code,
        before,
        after,
      })
      return after
    })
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
    return this.domainTx.run(async (client) => {
      const r = await client.query(
        `INSERT INTO currency_catalog(code, name, minor_units, enabled) VALUES ($1, $2, $3, $4)
         RETURNING code, name, minor_units, enabled, created_at`,
        [body.code, body.name, body.minorUnits, body.enabled],
      )
      const currency = mapCurrency(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.CurrencyCatalogCreated,
        entityType: 'currency_catalog',
        entityId: String(currency.code),
        before: null,
        after: currency,
      })
      return currency
    })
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
    return this.domainTx.run(async (client) => {
      const before = await loadCurrency(client, upper)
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
      const r = await client.query(
        `UPDATE currency_catalog SET ${sets.join(', ')} WHERE code = $1
         RETURNING code, name, minor_units, enabled, created_at`,
        params,
      )
      if (r.rows.length === 0) throw new NotFoundException()
      const after = mapCurrency(r.rows[0]!)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.CurrencyCatalogUpdated,
        entityType: 'currency_catalog',
        entityId: upper,
        before,
        after,
      })
      return after
    })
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
    let before: Record<string, unknown> | null = null
    try {
      before = (await this.loadCmsAccess(userId)) as unknown as Record<string, unknown>
    } catch (e) {
      if (!(e instanceof NotFoundException)) throw e
    }

    if (body.roles !== undefined) {
      for (const role of body.roles) {
        if (!CmsRoleIds.includes(role as CmsRoleId)) {
          throw new BadRequestException(`invalid role: ${role}`)
        }
      }
    }

    return this.domainTx.run(async (client) => {
      if (body.enabled !== undefined) {
        await client.query(
          `INSERT INTO cms_user_access(user_id, enabled, updated_at)
           VALUES ($1, $2, now())
           ON CONFLICT (user_id) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()`,
          [userId, body.enabled],
        )
      } else {
        await client.query(
          `INSERT INTO cms_user_access(user_id, enabled, updated_at) VALUES ($1, true, now())
           ON CONFLICT (user_id) DO NOTHING`,
          [userId],
        )
      }
      if (body.roles !== undefined) {
        await client.query(`DELETE FROM cms_user_role WHERE user_id = $1`, [userId])
        for (const roleId of body.roles) {
          await client.query(
            `INSERT INTO cms_user_role(user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [userId, roleId],
          )
        }
      }
      if (body.permissionOverrides !== undefined) {
        await client.query(`DELETE FROM cms_user_permission WHERE user_id = $1`, [userId])
        for (const o of body.permissionOverrides) {
          if (!isCmsGrantKey(o.permission)) {
            throw new BadRequestException(`invalid permission: ${o.permission}`)
          }
          await client.query(
            `INSERT INTO cms_user_permission(user_id, permission, effect) VALUES ($1, $2, $3)`,
            [userId, o.permission, o.effect],
          )
        }
      }
      const after = await loadCmsAccessRow(client, userId)
      await recordAdminAudit(this.audit, client, {
        action: AuditAction.CmsAccessUpdated,
        entityType: 'app_user',
        entityId: userId,
        before,
        after,
      })
      return after
    })
  }

  async saveDashboardLayout(userId: string, layout: DashboardLayout) {
    await this.pool.query(
      `UPDATE cms_user_access SET dashboard_layout = $2::jsonb, updated_at = now() WHERE user_id = $1`,
      [userId, JSON.stringify(layout)],
    )
  }
}

async function insertUser(
  client: PoolClient,
  body: { role: string; locale: string; currency: string; dataScope: string },
) {
  const r = await client.query(
    `INSERT INTO app_user(role, locale, currency, data_scope)
     VALUES ($1, $2, $3, $4)
     RETURNING id, role, locale, currency, data_scope, created_at`,
    [body.role, body.locale, body.currency, body.dataScope],
  )
  return mapUser(r.rows[0]!)
}

async function loadUser(client: PoolClient, id: string, visible: string[]) {
  const r = await client.query(
    `SELECT id, role, locale, currency, data_scope, created_at
     FROM app_user WHERE id = $1 AND data_scope = ANY($2::text[])`,
    [id, visible],
  )
  if (r.rows.length === 0) throw new NotFoundException()
  return mapUser(r.rows[0]!)
}

async function loadVenue(client: PoolClient, id: string, visible: string[]) {
  const r = await client.query(
    `SELECT id, owner_user_id, name, timezone, currency, data_scope, created_at
     FROM venue WHERE id = $1 AND data_scope = ANY($2::text[])`,
    [id, visible],
  )
  if (r.rows.length === 0) throw new NotFoundException()
  return mapVenue(r.rows[0]!)
}

async function loadOffer(client: PoolClient, id: string, visible: string[]) {
  const r = await client.query(
    `SELECT o.id, o.venue_id, o.title, o.status, o.data_scope, o.created_at, o.updated_at
     FROM offer o JOIN venue v ON v.id = o.venue_id
     WHERE o.id = $1 AND o.data_scope = ANY($2::text[]) AND v.data_scope = ANY($2::text[])`,
    [id, visible],
  )
  if (r.rows.length === 0) throw new NotFoundException()
  return mapOffer(r.rows[0]!)
}

async function loadLocale(client: PoolClient, code: string) {
  const r = await client.query(
    `SELECT code, name, enabled, created_at FROM locale_catalog WHERE code = $1`,
    [code],
  )
  if (r.rows.length === 0) throw new NotFoundException()
  return mapLocale(r.rows[0]!)
}

async function loadCurrency(client: PoolClient, code: string) {
  const r = await client.query(
    `SELECT code, name, minor_units, enabled, created_at FROM currency_catalog WHERE code = $1`,
    [code],
  )
  if (r.rows.length === 0) throw new NotFoundException()
  return mapCurrency(r.rows[0]!)
}

async function loadCmsAccessRow(client: PoolClient, userId: string) {
  const access = await client.query<{ enabled: boolean; dashboard_layout: unknown }>(
    `SELECT enabled, dashboard_layout FROM cms_user_access WHERE user_id = $1`,
    [userId],
  )
  if (access.rows.length === 0) throw new NotFoundException('no cms access record')
  const roles = await client.query<{ role_id: string }>(
    `SELECT role_id FROM cms_user_role WHERE user_id = $1 ORDER BY role_id`,
    [userId],
  )
  const overrides = await client.query<{ permission: string; effect: string }>(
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

async function recordAdminAudit(
  audit: AuditService,
  client: PoolClient,
  input: {
    action: string
    entityType: string
    entityId: string
    before: Record<string, unknown> | null
    after: Record<string, unknown>
  },
) {
  await audit.record(client, audit.resolveContext(), {
    action: input.action,
    links: [{ entityType: input.entityType, entityId: input.entityId, linkRole: 'subject' }],
    before: input.before,
    after: input.after,
  })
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

function mapVenueStaff(row: Record<string, unknown>) {
  return {
    id: row.id,
    userId: row.user_id,
    venueId: row.venue_id,
    venueRole: row.venue_role,
    userRole: row.user_role,
    locale: row.locale,
    currency: row.currency,
    dataScope: row.data_scope,
    activeFrom: row.active_from,
    activeTo: row.active_to,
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

function mapOfferDetail(
  row: Record<string, unknown>,
  tierRules: Awaited<ReturnType<typeof listTierRulesWithUsage>>,
  totalClaimsUsed: number,
) {
  return {
    ...mapOffer(row),
    description: row.description ?? null,
    budgetTotalMinor: row.budget_total_minor ?? null,
    budgetCommittedMinor: Number(row.budget_committed_minor ?? 0),
    maxTotalClaims: row.max_total_claims ?? null,
    totalClaimsUsed,
    tierRules: tierRules.map((r) => ({
      customerTier: r.customer_tier,
      maxClaims: r.max_claims,
      maxBudgetMinor: r.max_budget_minor,
      compensationMinor: r.compensation_minor,
      claimsUsed: r.claims_used,
      tierBudgetUsed: r.tier_budget_used,
    })),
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
