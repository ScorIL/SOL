import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createPgPool } from '../src/db'
import { loadEnv } from '../src/env'
import { runMigrations } from '../src/migrations/migrator'
import { LedgerService } from '../src/ledger/ledger.service'
import path from 'node:path'
import { Pool } from 'pg'

const env = loadEnv({
  ...process.env,
  // tests expect docker-compose.test.yml defaults
  POSTGRES_PORT: process.env.POSTGRES_PORT ?? '5332',
  POSTGRES_DB: process.env.POSTGRES_DB ?? 'sol_test',
})

describe('ledger + outbox (transactional)', () => {
  const pool = createPgPool(env)
  const ledger = new LedgerService(pool)

  beforeAll(async () => {
    // Ensure test DB exists (so tests can run without manual docker-compose).
    const admin = new Pool({
      host: env.POSTGRES_HOST,
      port: env.POSTGRES_PORT,
      user: env.POSTGRES_USER,
      password: env.POSTGRES_PASSWORD,
      database: 'postgres',
    })

    const exists = await admin.query<{ exists: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1) as exists`,
      [env.POSTGRES_DB],
    )
    if (!exists.rows[0]?.exists) {
      // Note: database identifiers can't be parametrized.
      await admin.query(`CREATE DATABASE "${env.POSTGRES_DB}"`)
    }
    await admin.end()

    const migrationsDir = path.resolve(__dirname, '../migrations')
    await runMigrations(pool, migrationsDir)
  })

  beforeEach(async () => {
    await pool.query('TRUNCATE wallet_ledger, event_outbox RESTART IDENTITY CASCADE')
  })

  it('writes wallet_ledger and event_outbox in one call', async () => {
    const userRes = await pool.query<{ id: string }>(
      `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
    )
    const userId = userRes.rows[0].id

    const res = await ledger.creditBonus({
      userId,
      currency: 'RUB',
      amountMinor: 500,
      idempotencyKey: 't1',
    })

    expect(res.ledger.user_id).toBe(userId)
    expect(res.outbox.type).toBe('wallet_ledger_posted')

    const ledgerCount = await pool.query<{ c: string }>(
      `SELECT count(*)::text as c FROM wallet_ledger`,
    )
    const outboxCount = await pool.query<{ c: string }>(
      `SELECT count(*)::text as c FROM event_outbox`,
    )

    expect(Number(ledgerCount.rows[0].c)).toBe(1)
    expect(Number(outboxCount.rows[0].c)).toBe(1)
  })

  it('is idempotent by idempotency_key and does not duplicate outbox', async () => {
    const userRes = await pool.query<{ id: string }>(
      `INSERT INTO app_user(role, locale, currency) VALUES ('customer','en','USD') RETURNING id`,
    )
    const userId = userRes.rows[0].id

    const r1 = await ledger.creditBonus({
      userId,
      currency: 'USD',
      amountMinor: 100,
      idempotencyKey: 'same-key',
    })
    const r2 = await ledger.creditBonus({
      userId,
      currency: 'USD',
      amountMinor: 100,
      idempotencyKey: 'same-key',
    })

    expect(r2.ledger.id).toBe(r1.ledger.id)
    expect(r2.outbox.dedupe_key).toBe(r1.outbox.dedupe_key)

    const ledgerCount = await pool.query<{ c: string }>(
      `SELECT count(*)::text as c FROM wallet_ledger`,
    )
    const outboxCount = await pool.query<{ c: string }>(
      `SELECT count(*)::text as c FROM event_outbox`,
    )
    expect(Number(ledgerCount.rows[0].c)).toBe(1)
    expect(Number(outboxCount.rows[0].c)).toBe(1)
  })
})
