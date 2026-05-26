import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createPgPool } from '../src/db'
import { loadEnv } from '../src/env'
import { runMigrations } from '../src/migrations/migrator'
import { LedgerService } from '../src/ledger/ledger.service'
import { AuditService } from '../src/nest/audit/audit.service'
import { createLedgerAuditWriter } from '../src/nest/audit/ledger-audit.adapter'
import { DomainTxService } from '../src/nest/domain/domain-tx.service'
import { systemContext } from '../src/nest/audit/audit.types'
import path from 'node:path'
import { Pool } from 'pg'

const env = loadEnv({
  ...process.env,
  POSTGRES_PORT: process.env.POSTGRES_PORT ?? '5332',
  POSTGRES_DB: process.env.POSTGRES_DB ?? 'sol_test',
})

describe('DomainTxService rollback', () => {
  const pool = createPgPool(env)
  let domainTx: DomainTxService
  let ledger: LedgerService

  beforeAll(async () => {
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
      await admin.query(`CREATE DATABASE "${env.POSTGRES_DB}"`)
    }
    await admin.end()

    await runMigrations(pool, path.resolve(__dirname, '../migrations'))

    const audit = new AuditService(pool)
    ledger = new LedgerService(pool, createLedgerAuditWriter(audit))
    domainTx = new DomainTxService(pool)
  })

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE entity_audit_link, entity_audit_event, wallet_ledger, event_outbox RESTART IDENTITY CASCADE',
    )
  })

  it('runRollback does not persist ledger, outbox, or audit', async () => {
    const userRes = await pool.query<{ id: string }>(
      `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
    )
    const userId = userRes.rows[0].id
    const traceId = 'rollback-trace-1'
    const auditCtx = {
      traceId,
      origin: 'system',
      auth: { userId, role: 'customer' },
      caller: null,
    }

    await domainTx.runRollback(async (client) => {
      await ledger.creditBonusInTx(client, {
        userId,
        currency: 'RUB',
        amountMinor: 100,
        idempotencyKey: 'rollback-key',
        auditContext: auditCtx,
      })
    })

    const ledgerCount = await pool.query<{ c: string }>(
      `SELECT count(*)::text as c FROM wallet_ledger`,
    )
    const outboxCount = await pool.query<{ c: string }>(
      `SELECT count(*)::text as c FROM event_outbox`,
    )
    const auditCount = await pool.query<{ c: string }>(
      `SELECT count(*)::text as c FROM entity_audit_event`,
    )

    expect(Number(ledgerCount.rows[0].c)).toBe(0)
    expect(Number(outboxCount.rows[0].c)).toBe(0)
    expect(Number(auditCount.rows[0].c)).toBe(0)
  })

  it('run commits ledger and audit', async () => {
    const userRes = await pool.query<{ id: string }>(
      `INSERT INTO app_user(role, locale, currency) VALUES ('customer','en','USD') RETURNING id`,
    )
    const userId = userRes.rows[0].id
    const ctx = systemContext('commit-trace-1')

    await domainTx.run(async (client) => {
      await ledger.creditBonusInTx(client, {
        userId,
        currency: 'USD',
        amountMinor: 50,
        idempotencyKey: 'commit-key',
        auditContext: {
          traceId: ctx.traceId,
          origin: 'system',
          auth: { userId, role: 'customer' },
          caller: null,
        },
      })
    })

    const auditCount = await pool.query<{ c: string }>(
      `SELECT count(*)::text as c FROM entity_audit_event`,
    )
    expect(Number(auditCount.rows[0].c)).toBe(1)
  })
})
