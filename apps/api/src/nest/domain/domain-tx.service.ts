import { Inject, Injectable } from '@nestjs/common'
import type { Pool, PoolClient } from 'pg'
import { PG_POOL } from '../tokens'

export type DomainTxOptions = Readonly<{
  /** When true, always ROLLBACK — domain writes and audit are not persisted. */
  rollback?: boolean
}>

/**
 * Single transaction boundary for domain writes + audit + outbox.
 * Audit rows live in the same TX — ROLLBACK removes them with domain data.
 */
@Injectable()
export class DomainTxService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async run<T>(fn: (client: PoolClient) => Promise<T>, opts?: DomainTxOptions): Promise<T> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const result = await fn(client)
      if (opts?.rollback) {
        await client.query('ROLLBACK')
      } else {
        await client.query('COMMIT')
      }
      return result
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  }

  /** Validate domain rules without persisting writes or audit. */
  async runRollback<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    return this.run(fn, { rollback: true })
  }
}
