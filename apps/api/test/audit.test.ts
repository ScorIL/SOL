import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPgPool } from '../src/db'
import { loadEnv } from '../src/env'
import { runMigrations } from '../src/migrations/migrator'
import { LedgerService } from '../src/ledger/ledger.service'
import { AuditService } from '../src/nest/audit/audit.service'
import { createLedgerAuditWriter } from '../src/nest/audit/ledger-audit.adapter'
import { AuditAction } from '../src/nest/audit/audit.actions'
import { systemContext } from '../src/nest/audit/audit.types'
import path from 'node:path'
import { Pool } from 'pg'

const env = loadEnv({
  ...process.env,
  POSTGRES_PORT: process.env.POSTGRES_PORT ?? '5332',
  POSTGRES_DB: process.env.POSTGRES_DB ?? 'sol_test',
})

describe('entity audit', () => {
  const pool = createPgPool(env)
  let audit: AuditService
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

    const migrationsDir = path.resolve(__dirname, '../migrations')
    await runMigrations(pool, migrationsDir)

    audit = new AuditService(pool)
    ledger = new LedgerService(pool, createLedgerAuditWriter(audit))
  })

  beforeEach(async () => {
    await pool.query(
      'TRUNCATE entity_audit_link, entity_audit_event, wallet_ledger, event_outbox RESTART IDENTITY CASCADE',
    )
  })

  it('records audit event with traceId and links on ledger credit', async () => {
    const traceId = 'audit-test-trace-001'
    const logSpy = vi.spyOn(console, 'log')

    const userRes = await pool.query<{ id: string }>(
      `INSERT INTO app_user(role, locale, currency) VALUES ('customer','ru','RUB') RETURNING id`,
    )
    const userId = userRes.rows[0].id

    const ctx = systemContext(traceId)
    await ledger.creditBonus({
      userId,
      currency: 'RUB',
      amountMinor: 500,
      idempotencyKey: 'audit-t1',
      auditContext: {
        traceId: ctx.traceId,
        origin: 'system',
        auth: { userId, role: 'customer' },
        caller: null,
      },
    })

    const byTrace = await audit.listByTraceId({ traceId, limit: 10, offset: 0 })
    expect(byTrace).toHaveLength(1)
    expect(byTrace[0].action).toBe(AuditAction.WalletLedgerPosted)
    expect(byTrace[0].traceId).toBe(traceId)
    expect(byTrace[0].changes.length).toBeGreaterThan(0)
    expect(byTrace[0].changes.some((c) => c.field === 'amountMinor' && c.op === 'add')).toBe(true)

    const row = await pool.query<{ payload: Record<string, unknown> }>(
      `SELECT payload FROM entity_audit_event WHERE trace_id = $1 LIMIT 1`,
      [traceId],
    )
    expect(row.rows[0].payload.old_data).toEqual({})
    expect(row.rows[0].payload.new_data).toMatchObject({ amountMinor: 500, currency: 'RUB' })
    expect(row.rows[0].payload.changes).toBeUndefined()
    expect(row.rows[0].payload.ledgerId).toBeDefined()

    expect(byTrace[0].oldData).toEqual({})
    expect(byTrace[0].newData).toMatchObject({ amountMinor: 500 })
    expect(byTrace[0].links.some((l) => l.entityType === 'app_user' && l.entityId === userId)).toBe(
      true,
    )

    const byEntity = await audit.listByEntity({
      entityType: 'app_user',
      entityId: userId,
      limit: 10,
      offset: 0,
    })
    expect(byEntity).toHaveLength(1)

    const outbox = await pool.query<{ payload: { traceId?: string } }>(
      `SELECT payload FROM event_outbox LIMIT 1`,
    )
    expect(outbox.rows[0].payload.traceId).toBe(traceId)

    const auditLogLine = logSpy.mock.calls
      .map((c) => String(c[0]))
      .find((line) => line.includes('audit.recorded') && line.includes(traceId))
    expect(auditLogLine).toBeDefined()

    logSpy.mockRestore()
  })

  it('does not duplicate audit on idempotent ledger credit', async () => {
    const userRes = await pool.query<{ id: string }>(
      `INSERT INTO app_user(role, locale, currency) VALUES ('customer','en','USD') RETURNING id`,
    )
    const userId = userRes.rows[0].id
    const auditCtx = {
      traceId: 'idem-trace-1',
      origin: 'system',
      auth: { userId, role: 'customer' },
      caller: null,
    }

    await ledger.creditBonus({
      userId,
      currency: 'USD',
      amountMinor: 100,
      idempotencyKey: 'same-audit-key',
      auditContext: auditCtx,
    })
    await ledger.creditBonus({
      userId,
      currency: 'USD',
      amountMinor: 100,
      idempotencyKey: 'same-audit-key',
      auditContext: { ...auditCtx, traceId: 'idem-trace-2' },
    })

    const count = await pool.query<{ c: string }>(
      `SELECT count(*)::text as c FROM entity_audit_event`,
    )
    expect(Number(count.rows[0].c)).toBe(1)
  })
})
