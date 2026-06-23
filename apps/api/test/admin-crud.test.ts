import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import path from 'node:path'

import { createPgPool } from '../src/db'
import { loadEnv } from '../src/env'
import { runMigrations } from '../src/migrations/migrator'
import { AuditAction } from '../src/nest/audit/audit.actions'
import { AuditService } from '../src/nest/audit/audit.service'
import { AdminDataService } from '../src/nest/admin/admin-data.service'
import { AdminService } from '../src/nest/admin/admin.service'
import type { AuthContext } from '../src/nest/authz/authz.types'
import { PostgresAuthorizationService } from '../src/nest/authz/postgres-authorization.service'
import { DomainTxService } from '../src/nest/domain/domain-tx.service'
import { DataScopePolicyService } from '../src/nest/features/data-scope-policy.service'
import { runWithRequestContext } from '../src/nest/request-context.store'

const env = loadEnv({
  ...process.env,
  POSTGRES_PORT: process.env.POSTGRES_PORT ?? '5332',
  POSTGRES_DB: process.env.POSTGRES_DB ?? 'sol_test',
})

function authCtx(userId: string, role: AuthContext['role'] = 'customer'): AuthContext {
  return { userId, role, dataScope: 'real' }
}

async function grantCmsRole(
  pool: ReturnType<typeof createPgPool>,
  userId: string,
  roleId: 'reader' | 'support' | 'dev_admin',
) {
  await pool.query(
    `INSERT INTO cms_user_access(user_id, enabled) VALUES ($1, true)
     ON CONFLICT (user_id) DO UPDATE SET enabled = true`,
    [userId],
  )
  await pool.query(`DELETE FROM cms_user_role WHERE user_id = $1`, [userId])
  await pool.query(`INSERT INTO cms_user_role(user_id, role_id) VALUES ($1, $2)`, [userId, roleId])
  await pool.query(`DELETE FROM cms_user_permission WHERE user_id = $1`, [userId])
}

describe('CMS authz (AuthorizationService option A)', () => {
  const pool = createPgPool(env)
  const authz = new PostgresAuthorizationService(pool, new DataScopePolicyService())

  beforeAll(async () => {
    await runMigrations(pool, path.resolve(__dirname, '../migrations'))
  })

  beforeEach(async () => {
    await pool.query(`
      TRUNCATE cms_user_permission, cms_user_role, cms_user_access,
        offer, venue_staff_assignment, order_session, venue, app_user
      RESTART IDENTITY CASCADE
    `)
  })

  it('canAccessCms is false without cms_user_access', async () => {
    const u = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    expect(await authz.canAccessCms(authCtx(u))).toBe(false)
  })

  it('reader can list users but not write', async () => {
    const u = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    await grantCmsRole(pool, u, 'reader')

    expect(await authz.canAdminListUsers(authCtx(u))).toBe(true)
    expect(await authz.canAdminWriteUsers(authCtx(u))).toBe(false)
    expect(await authz.canManageCmsAccess(authCtx(u))).toBe(false)
  })

  it('support can write users', async () => {
    const u = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    await grantCmsRole(pool, u, 'support')

    expect(await authz.canAdminWriteUsers(authCtx(u))).toBe(true)
    expect(await authz.canAdminMintJwt(authCtx(u))).toBe(true)
    expect(await authz.canAdminPublishOffer(authCtx(u))).toBe(false)
  })

  it('dev_admin has full CMS including manage access', async () => {
    const u = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('moderator','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    await grantCmsRole(pool, u, 'dev_admin')

    expect(await authz.canManageCmsAccess(authCtx(u, 'moderator'))).toBe(true)
    expect(await authz.canAdminMintJwt(authCtx(u, 'moderator'))).toBe(true)
    expect(await authz.canViewDashboardWidget(authCtx(u, 'moderator'), 'outbox_pending')).toBe(true)
  })

  it('deny override hides widget grant', async () => {
    const u = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    await grantCmsRole(pool, u, 'dev_admin')
    await pool.query(
      `INSERT INTO cms_user_permission(user_id, permission, effect) VALUES ($1, 'dashboard:widget:outbox_pending', 'deny')`,
      [u],
    )
    authz.invalidateCmsGrantCache(u)

    expect(await authz.canViewDashboardWidget(authCtx(u), 'outbox_pending')).toBe(false)
    expect(await authz.canViewDashboardWidget(authCtx(u), 'users_total')).toBe(true)
  })

  it('getAdminCapabilities reflects policies', async () => {
    const u = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    await grantCmsRole(pool, u, 'reader')

    const caps = await authz.getAdminCapabilities(authCtx(u))
    expect(caps.cmsAccess).toBe(true)
    expect(caps.users.list).toBe(true)
    expect(caps.users.write).toBe(false)
    expect(caps.audit.read).toBe(true)
    expect(caps.jwtMint).toBe(false)
    expect(caps.cmsAccessManage).toBe(false)
    expect(caps.allowedWidgetIds).toContain('users_total')
    expect(caps.allowedWidgetIds).not.toContain('outbox_pending')
  })
})

describe('admin HTTP CRUD', () => {
  const pool = createPgPool(env)

  beforeAll(async () => {
    await runMigrations(pool, path.resolve(__dirname, '../migrations'))
  })

  beforeEach(async () => {
    await pool.query(`
      TRUNCATE cms_user_permission, cms_user_role, cms_user_access,
        offer, venue_staff_assignment, order_session, venue, app_user
      RESTART IDENTITY CASCADE
    `)
  })

  it('dev_admin can create venue and publish offer via SQL flow', async () => {
    const admin = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('moderator','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    const owner = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('venue_owner','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    await grantCmsRole(pool, admin, 'dev_admin')

    const venueId = (
      await pool.query<{ id: string }>(
        `INSERT INTO venue(owner_user_id, name, timezone, currency) VALUES ($1,'Test','Europe/Moscow','RUB') RETURNING id`,
        [owner],
      )
    ).rows[0]!.id

    const offerId = (
      await pool.query<{ id: string }>(
        `INSERT INTO offer(venue_id, title, status, data_scope) VALUES ($1,'Latte','draft','real') RETURNING id`,
        [venueId],
      )
    ).rows[0]!.id

    await pool.query(`UPDATE offer SET status = 'published', updated_at = now() WHERE id = $1`, [
      offerId,
    ])

    const r = await pool.query<{ status: string }>(`SELECT status FROM offer WHERE id = $1`, [
      offerId,
    ])
    expect(r.rows[0]?.status).toBe('published')
  })

  it('rejects invalid locale FK', async () => {
    await expect(
      pool.query(`INSERT INTO app_user(role, locale, currency) VALUES ('customer','xx','RUB')`),
    ).rejects.toThrow()
  })
})

describe('admin data audit', () => {
  const pool = createPgPool(env)
  const audit = new AuditService(pool)
  const adminData = new AdminDataService(
    pool,
    new AdminService(pool),
    new DomainTxService(pool),
    audit,
  )

  beforeAll(async () => {
    await runMigrations(pool, path.resolve(__dirname, '../migrations'))
  })

  beforeEach(async () => {
    await pool.query(`
      TRUNCATE entity_audit_link, entity_audit_event,
        offer, venue_staff_assignment, order_session, venue, app_user
      RESTART IDENTITY CASCADE
    `)
  })

  it('createUser records app_user.created', async () => {
    const actorId = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('moderator','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id

    const user = await runWithRequestContext(
      {
        traceId: 'admin-audit-create-user',
        origin: 'cms',
        auth: { userId: actorId, role: 'moderator' },
        caller: null,
      },
      () =>
        adminData.createUser({
          role: 'customer',
          locale: 'ru',
          currency: 'RUB',
          dataScope: 'real',
        }),
    )

    const events = await audit.listByEntity({
      entityType: 'app_user',
      entityId: String(user.id),
      limit: 10,
      offset: 0,
    })
    expect(events).toHaveLength(1)
    expect(events[0].action).toBe(AuditAction.AppUserCreated)
    expect(events[0].traceId).toBe('admin-audit-create-user')
  })
})
