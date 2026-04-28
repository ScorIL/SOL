import { Inject, Injectable } from '@nestjs/common'
import type { Pool, PoolClient } from 'pg'
import { PG_POOL } from '../tokens'
import type { OutboxRow } from './outbox.types'

@Injectable()
export class OutboxService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async withTx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect()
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

  /**
   * Fetch a batch of pending events using SKIP LOCKED to allow multiple workers.
   * We don't change status here; the row-level lock prevents double-processing
   * within the same transaction.
   */
  async claimPendingBatch(client: PoolClient, limit: number): Promise<OutboxRow[]> {
    const res = await client.query<OutboxRow>(
      `
        SELECT *
        FROM event_outbox
        WHERE status = 'pending'
        ORDER BY created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT $1
      `,
      [limit],
    )
    return res.rows
  }

  async markPublished(client: PoolClient, id: string) {
    await client.query(
      `UPDATE event_outbox SET status='published', published_at=now(), last_error=NULL WHERE id=$1`,
      [id],
    )
  }

  async markFailed(client: PoolClient, id: string, err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    await client.query(`UPDATE event_outbox SET status='failed', last_error=$2 WHERE id=$1`, [
      id,
      msg,
    ])
  }
}
