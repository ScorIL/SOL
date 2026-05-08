import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import path from 'node:path'

import { createPgPool } from '../src/db'
import { loadEnv } from '../src/env'
import { runMigrations } from '../src/migrations/migrator'
import { PostgresAuthorizationService } from '../src/nest/authz/postgres-authorization.service'
import { parseRoom } from '../src/nest/authz/authz.types'
import type { FeatureFlagsService } from '../src/nest/features/feature-flags.service'

const env = loadEnv({
  ...process.env,
  POSTGRES_PORT: process.env.POSTGRES_PORT ?? '5332',
  POSTGRES_DB: process.env.POSTGRES_DB ?? 'sol_test',
})

describe('authz (postgres) room ACL', () => {
  const pool = createPgPool(env)
  const mockFlags = {
    getDeploymentTier: () => 'development' as const,
  } as Pick<FeatureFlagsService, 'getDeploymentTier'>
  const authz = new PostgresAuthorizationService(pool, mockFlags as FeatureFlagsService)

  beforeAll(async () => {
    const migrationsDir = path.resolve(__dirname, '../migrations')
    await runMigrations(pool, migrationsDir)
  })

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE feature_flag, venue_staff_assignment, order_session, venue, app_user RESTART IDENTITY CASCADE',
    )
  })

  it('allows user room only for self', async () => {
    const u1 = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id
    const u2 = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','en','USD') RETURNING id`,
      )
    ).rows[0]!.id

    const room1 = parseRoom(`user:${u1}`)!
    const room2 = parseRoom(`user:${u2}`)!

    expect(await authz.canJoinRoom({ userId: u1, role: 'customer' }, room1)).toBe(true)
    expect(await authz.canJoinRoom({ userId: u1, role: 'customer' }, room2)).toBe(false)
  })

  it('allows venue room for owner and active staff assignment', async () => {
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

    const venueId = (
      await pool.query<{ id: string }>(
        `INSERT INTO venue(owner_user_id, name, timezone, currency) VALUES ($1,'cafe','Europe/Moscow','RUB') RETURNING id`,
        [owner],
      )
    ).rows[0]!.id

    await pool.query(
      `INSERT INTO venue_staff_assignment(user_id, venue_id, role, active_from, active_to)
       VALUES ($1,$2,'waiter', now() - interval '1 hour', now() + interval '1 hour')`,
      [staff, venueId],
    )

    const venueRoom = parseRoom(`venue:${venueId}`)!

    expect(await authz.canJoinRoom({ userId: owner, role: 'venue_owner' }, venueRoom)).toBe(true)
    expect(await authz.canJoinRoom({ userId: staff, role: 'venue_staff' }, venueRoom)).toBe(true)
  })

  it('allows order room for customer or venue owner/staff', async () => {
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
    const stranger = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('customer','en','USD') RETURNING id`,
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

    const orderSessionId = (
      await pool.query<{ id: string }>(
        `INSERT INTO order_session(customer_user_id, venue_id, status, currency)
         VALUES ($1,$2,'created','RUB') RETURNING id`,
        [customer, venueId],
      )
    ).rows[0]!.id

    const orderRoom = parseRoom(`order:${orderSessionId}`)!

    expect(await authz.canJoinRoom({ userId: customer, role: 'customer' }, orderRoom)).toBe(true)
    expect(await authz.canJoinRoom({ userId: owner, role: 'venue_owner' }, orderRoom)).toBe(true)
    expect(await authz.canJoinRoom({ userId: staff, role: 'venue_staff' }, orderRoom)).toBe(true)
    expect(await authz.canJoinRoom({ userId: stranger, role: 'customer' }, orderRoom)).toBe(false)
  })
})
