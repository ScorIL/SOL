import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import path from 'node:path'

import { createPgPool } from '../src/db'
import { loadEnv } from '../src/env'
import { runMigrations } from '../src/migrations/migrator'
import { AuditAction } from '../src/nest/audit/audit.actions'
import { AuditService } from '../src/nest/audit/audit.service'
import type { AuthContext } from '../src/nest/authz/authz.types'
import { PostgresAuthorizationService } from '../src/nest/authz/postgres-authorization.service'
import { DomainTxService } from '../src/nest/domain/domain-tx.service'
import { DataScopePolicyService } from '../src/nest/features/data-scope-policy.service'
import { OrderSessionService } from '../src/nest/order-session/order-session.service'
import { runWithRequestContext } from '../src/nest/request-context.store'

const env = loadEnv({
  ...process.env,
  POSTGRES_PORT: process.env.POSTGRES_PORT ?? '5332',
  POSTGRES_DB: process.env.POSTGRES_DB ?? 'sol_test',
})

function authCtx(userId: string, role: AuthContext['role'] = 'customer'): AuthContext {
  return { userId, role, dataScope: 'real' }
}

describe('order session service', () => {
  const pool = createPgPool(env)
  const audit = new AuditService(pool)
  const authz = new PostgresAuthorizationService(pool, new DataScopePolicyService())
  const orders = new OrderSessionService(
    pool,
    new DomainTxService(pool),
    audit,
    authz,
    new DataScopePolicyService(),
  )

  beforeAll(async () => {
    await runMigrations(pool, path.resolve(__dirname, '../migrations'))
  })

  beforeEach(async () => {
    await pool.query(`
      TRUNCATE entity_audit_link, entity_audit_event, event_outbox,
        offer, venue_staff_assignment, order_session, venue, app_user
      RESTART IDENTITY CASCADE
    `)
  })

  it('customer creates and staff confirms order session', async () => {
    const owner = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('venue_owner','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    const staff = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('venue_staff','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    const customer = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id

    const venueId = (
      await pool.query<{ id: string }>(
        `INSERT INTO venue(owner_user_id, name, timezone, currency) VALUES ($1,'cafe','Europe/Moscow','RUB') RETURNING id`,
        [owner],
      )
    ).rows[0]!.id

    await pool.query(
      `INSERT INTO venue_staff_assignment(user_id, venue_id, role, active_from, active_to)
       VALUES ($1,$2,'admin', now() - interval '1 hour', now() + interval '1 hour')`,
      [staff, venueId],
    )

    const created = await runWithRequestContext(
      {
        traceId: 'order-create-1',
        origin: 'client_app',
        auth: { userId: customer, role: 'customer' },
        caller: null,
      },
      () => orders.create(authCtx(customer, 'customer'), venueId),
    )
    expect(created.status).toBe('created')

    const events = await audit.listByEntity({
      entityType: 'order_session',
      entityId: created.id,
      limit: 5,
      offset: 0,
    })
    expect(events[0]?.action).toBe(AuditAction.OrderSessionCreated)

    const outbox = await pool.query<{ type: string }>(
      `SELECT type FROM event_outbox WHERE payload->>'orderSessionId' = $1`,
      [created.id],
    )
    expect(outbox.rows.some((r) => r.type === 'order_session_updated')).toBe(true)

    const confirmed = await runWithRequestContext(
      {
        traceId: 'order-confirm-1',
        origin: 'venue_app',
        auth: { userId: staff, role: 'venue_staff' },
        caller: null,
      },
      () => orders.confirm(authCtx(staff, 'venue_staff'), created.id),
    )
    expect(confirmed.status).toBe('confirmed')
  })

  it('rejects confirm from customer', async () => {
    const owner = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('venue_owner','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    const customer = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    const venueId = (
      await pool.query<{ id: string }>(
        `INSERT INTO venue(owner_user_id, name, timezone, currency) VALUES ($1,'cafe','Europe/Moscow','RUB') RETURNING id`,
        [owner],
      )
    ).rows[0]!.id

    const created = await orders.create(authCtx(customer, 'customer'), venueId)

    await expect(orders.confirm(authCtx(customer, 'customer'), created.id)).rejects.toThrow(
      /Venue staff required/,
    )
  })
})
