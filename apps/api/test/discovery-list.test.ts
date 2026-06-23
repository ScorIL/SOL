import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import path from 'node:path'

import { createPgPool } from '../src/db'
import { loadEnv } from '../src/env'
import { runMigrations } from '../src/migrations/migrator'

const env = loadEnv({
  ...process.env,
  POSTGRES_PORT: process.env.POSTGRES_PORT ?? '5332',
  POSTGRES_DB: process.env.POSTGRES_DB ?? 'sol_test',
})

describe('discovery listing (data_scope filtering)', () => {
  const pool = createPgPool(env)

  beforeAll(async () => {
    const migrationsDir = path.resolve(__dirname, '../migrations')
    await runMigrations(pool, migrationsDir)
  })

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE offer_claim, offer, venue_staff_assignment, order_session, venue, app_user RESTART IDENTITY CASCADE',
    )
  })

  it('lists only venues whose data_scope fits viewer-visible scopes', async () => {
    const owner = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('venue_owner','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id

    const vReal = (
      await pool.query<{ id: string }>(
        `INSERT INTO venue(owner_user_id, name, timezone, currency, data_scope)
         VALUES ($1,'real cafe','Europe/Moscow','RUB','real') RETURNING id`,
        [owner],
      )
    ).rows[0]!.id
    await pool.query(
      `INSERT INTO venue(owner_user_id, name, timezone, currency, data_scope)
       VALUES ($1,'qa cafe','Europe/Moscow','RUB','qa')`,
      [owner],
    )

    const visibleRealOnly = ['real']
    const r = await pool.query<{ id: string }>(
      `SELECT id FROM venue WHERE data_scope = ANY($1::text[]) ORDER BY name`,
      [visibleRealOnly],
    )
    expect(r.rows.map((x) => x.id)).toEqual([vReal])
  })

  it('published offers inherit visibility via venue + offer data_scope', async () => {
    const owner = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('venue_owner','ru','RUB') RETURNING id`,
      )
    ).rows[0]!.id

    const vQa = (
      await pool.query<{ id: string }>(
        `INSERT INTO venue(owner_user_id, name, timezone, currency, data_scope)
         VALUES ($1,'qa only','Europe/Moscow','RUB','qa') RETURNING id`,
        [owner],
      )
    ).rows[0]!.id

    await pool.query(
      `INSERT INTO offer(venue_id, title, status, data_scope)
       VALUES ($1,'Espresso minus','published','qa')`,
      [vQa],
    )

    const visible = ['real', 'qa']

    const r = await pool.query<{ title: string }>(
      `
        SELECT o.title
        FROM offer o
        INNER JOIN venue v ON v.id = o.venue_id
        WHERE o.venue_id = $1
          AND o.status = 'published'
          AND v.data_scope = ANY($2::text[])
          AND o.data_scope = ANY($2::text[])
        ORDER BY o.title
      `,
      [vQa, visible],
    )
    expect(r.rows.map((x) => x.title)).toEqual(['Espresso minus'])

    const r2 = await pool.query<{ title: string }>(
      `
        SELECT o.title
        FROM offer o
        INNER JOIN venue v ON v.id = o.venue_id
        WHERE o.venue_id = $1
          AND o.status = 'published'
          AND v.data_scope = ANY($2::text[])
          AND o.data_scope = ANY($2::text[])
      `,
      [vQa, ['real']],
    )
    expect(r2.rows.length).toBe(0)
  })
})
