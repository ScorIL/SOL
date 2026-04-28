import type { Pool, PoolClient } from 'pg'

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
  constructor(private readonly pool: Pool) {}

  /**
   * Minimal, server-authoritative credit operation:
   * - inserts into wallet_ledger
   * - inserts into event_outbox
   * Both are done in the same DB transaction.
   */
  async creditBonus(params: {
    userId: string
    currency: string
    amountMinor: number
    idempotencyKey: string
  }): Promise<{ ledger: LedgerEntry; outbox: OutboxEvent }> {
    const { userId, currency, amountMinor, idempotencyKey } = params

    if (!Number.isInteger(amountMinor)) throw new Error('amountMinor must be integer')
    if (!idempotencyKey) throw new Error('idempotencyKey is required')

    return withTx(this.pool, async (c) => {
      const ledgerRes = await c.query<LedgerEntry>(
        `
          INSERT INTO wallet_ledger(user_id, type, currency, amount_minor, idempotency_key)
          VALUES ($1, 'bonus_credit', $2, $3, $4)
          ON CONFLICT (user_id, idempotency_key) DO NOTHING
          RETURNING *
        `,
        [userId, currency, amountMinor, idempotencyKey],
      )

      let ledger = ledgerRes.rows[0]
      if (!ledger) {
        const existing = await c.query<LedgerEntry>(
          `SELECT * FROM wallet_ledger WHERE user_id = $1 AND idempotency_key = $2 LIMIT 1`,
          [userId, idempotencyKey],
        )
        ledger = existing.rows[0]
        if (!ledger) throw new Error('Idempotency conflict but existing row not found')
      }

      const dedupeKey = `wallet_ledger_posted:${ledger.id}`
      const payload = {
        ledgerId: ledger.id,
        userId: ledger.user_id,
      }

      const outboxRes = await c.query<OutboxEvent>(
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
        const existing = await c.query<OutboxEvent>(
          `SELECT * FROM event_outbox WHERE dedupe_key = $1 LIMIT 1`,
          [dedupeKey],
        )
        outbox = existing.rows[0]
        if (!outbox) throw new Error('Outbox dedupe conflict but existing row not found')
      }

      return { ledger, outbox }
    })
  }
}
