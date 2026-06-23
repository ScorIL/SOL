import type { Pool, PoolClient } from 'pg'
import type { EntityAuditWriter, LedgerAuditContext } from './ledger-audit'
import { AuditAction } from '../nest/audit/audit.actions'

export type LedgerEntry = Readonly<{
  id: string
  user_id: string
  type: string
  currency: string
  amount_minor: number
  order_session_id: string | null
  idempotency_key: string | null
  created_at: string
}>

export type OutboxEvent = Readonly<{
  id: string
  type: string
  payload: unknown
  status: string
  dedupe_key: string | null
  created_at: string
  published_at: string | null
  last_error: string | null
}>

async function withTx<T>(pool: Pool, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const res = await fn(client)
    await client.query('COMMIT')
    return res
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    client.release()
  }
}

export class LedgerService {
  constructor(
    private readonly pool: Pool,
    private readonly audit?: EntityAuditWriter,
  ) {}

  /**
   * Minimal, server-authoritative credit operation:
   * - inserts into wallet_ledger
   * - inserts into event_outbox
   * - records entity_audit_event (when audit writer is configured)
   * All are done in the same DB transaction.
   */
  async creditBonus(params: {
    userId: string
    currency: string
    amountMinor: number
    idempotencyKey: string
    orderSessionId?: string | null
    auditContext?: LedgerAuditContext
  }): Promise<{ ledger: LedgerEntry; outbox: OutboxEvent }> {
    return withTx(this.pool, (client) => this.creditBonusInTx(client, params))
  }

  /**
   * Same as creditBonus but uses an existing transaction (e.g. DomainTxService).
   * ROLLBACK of the outer transaction removes ledger, outbox, and audit rows.
   */
  async creditBonusInTx(
    client: PoolClient,
    params: {
      userId: string
      currency: string
      amountMinor: number
      idempotencyKey: string
      orderSessionId?: string | null
      auditContext?: LedgerAuditContext
    },
  ): Promise<{ ledger: LedgerEntry; outbox: OutboxEvent }> {
    const { userId, currency, amountMinor, idempotencyKey, orderSessionId, auditContext } = params

    if (!Number.isInteger(amountMinor)) throw new Error('amountMinor must be integer')
    if (!idempotencyKey) throw new Error('idempotencyKey is required')

    const ctx = this.audit?.resolveContext(auditContext)

    const ledgerRes = await client.query<LedgerEntry>(
      `
        INSERT INTO wallet_ledger(user_id, type, currency, amount_minor, order_session_id, idempotency_key)
        VALUES ($1, 'bonus_credit', $2, $3, $4, $5)
        ON CONFLICT (user_id, idempotency_key) DO NOTHING
        RETURNING *
      `,
      [userId, currency, amountMinor, orderSessionId ?? null, idempotencyKey],
    )

    const isNewLedger = ledgerRes.rows.length > 0
    let ledger = ledgerRes.rows[0]
    if (!ledger) {
      const existing = await client.query<LedgerEntry>(
        `SELECT * FROM wallet_ledger WHERE user_id = $1 AND idempotency_key = $2 LIMIT 1`,
        [userId, idempotencyKey],
      )
      ledger = existing.rows[0]
      if (!ledger) throw new Error('Idempotency conflict but existing row not found')
    }

    const traceId = ctx?.traceId
    const dedupeKey = `wallet_ledger_posted:${ledger.id}`
    const payload = {
      ledgerId: ledger.id,
      userId: ledger.user_id,
      ...(traceId ? { traceId } : {}),
    }

    const outboxRes = await client.query<OutboxEvent>(
      `
        INSERT INTO event_outbox(type, payload, dedupe_key)
        VALUES ('wallet_ledger_posted', $1::jsonb, $2)
        ON CONFLICT (dedupe_key) DO NOTHING
        RETURNING *
      `,
      [JSON.stringify(payload), dedupeKey],
    )

    let outbox = outboxRes.rows[0]
    if (!outbox) {
      const existing = await client.query<OutboxEvent>(
        `SELECT * FROM event_outbox WHERE dedupe_key = $1 LIMIT 1`,
        [dedupeKey],
      )
      outbox = existing.rows[0]
      if (!outbox) throw new Error('Outbox dedupe conflict but existing row not found')
    }

    if (isNewLedger && this.audit && ctx) {
      const snapshot = {
        type: ledger.type,
        currency: ledger.currency,
        amountMinor: ledger.amount_minor,
        userId: ledger.user_id,
      }
      await this.audit.record(client, ctx, {
        action: AuditAction.WalletLedgerPosted,
        links: [
          { entityType: 'app_user', entityId: ledger.user_id, linkRole: 'subject' },
          { entityType: 'wallet_ledger', entityId: ledger.id, linkRole: 'subject' },
        ],
        payload: { ledgerId: ledger.id },
        before: null,
        after: snapshot,
      })
    }

    return { ledger, outbox }
  }
}
