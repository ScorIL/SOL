import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Worker } from 'bullmq'
import type { Job } from 'bullmq'
import { loadEnv } from '../../env'
import { OutboxService } from './outbox.service'
import { RealtimeGateway } from '../realtime.gateway'
import type { OutboxRow } from './outbox.types'
import type { PoolClient } from 'pg'
import { requestContextStorage } from '../request-context.store'
import { systemContext } from '../audit/audit.types'
import { solLog } from '../sol-logger'

@Injectable()
export class OutboxWorker implements OnModuleInit, OnModuleDestroy {
  private worker: Worker | undefined

  constructor(
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(RealtimeGateway) private readonly realtime: RealtimeGateway,
  ) {}

  async onModuleInit() {
    const env = loadEnv(process.env)
    solLog.info('outbox.worker.init', {
      traceId: systemContext().traceId,
      outboxInjected: Boolean(this.outbox),
      realtimeInjected: Boolean(this.realtime),
    })
    this.worker = new Worker(
      'outbox',
      async (job: Job) => {
        if (job.name !== 'scan') return
        await this.scanOnce()
      },
      {
        connection: { host: env.REDIS_HOST, port: env.REDIS_PORT },
      },
    )
    this.worker.on('failed', (job, err) => {
      solLog.error('outbox.job.failed', {
        traceId: systemContext().traceId,
        jobId: job?.id ?? null,
        jobName: job?.name ?? null,
        error: err instanceof Error ? err.message : String(err),
      })
    })
    solLog.info('outbox.worker.started', { traceId: systemContext().traceId })
  }

  async onModuleDestroy() {
    await this.worker?.close()
  }

  private async scanOnce() {
    const limit = 50
    await this.outbox.withTx(async (c) => {
      const rows = await this.outbox.claimPendingBatch(c, limit)
      if (rows.length > 0) {
        solLog.info('outbox.claimed', {
          traceId: systemContext().traceId,
          count: rows.length,
        })
      }
      for (const row of rows) {
        await this.processOne(c, row)
      }
    })
  }

  private async processOne(client: PoolClient, row: OutboxRow) {
    const payload = row.payload as Record<string, unknown> | null
    const traceId =
      typeof payload?.traceId === 'string' && payload.traceId.length > 0
        ? payload.traceId
        : row.id
    const ctx = systemContext(traceId)

    await new Promise<void>((resolve, reject) => {
      requestContextStorage.run(ctx as never, () => {
        void (async () => {
          try {
            await this.dispatch(row.type, row.payload)
            await this.outbox.markPublished(client, row.id)
            solLog.info('outbox.published', {
              traceId,
              outboxId: row.id,
              type: row.type,
            })
            resolve()
          } catch (e) {
            solLog.error('outbox.failed', {
              traceId,
              outboxId: row.id,
              type: row.type,
              error: e instanceof Error ? e.message : String(e),
            })
            await this.outbox.markFailed(client, row.id, e)
            resolve()
          }
        })().catch(reject)
      })
    })
  }

  private async dispatch(type: string, payload: any) {
    if (type === 'wallet_ledger_posted') {
      const userId = payload?.userId
      if (typeof userId === 'string' && userId.length > 0) {
        this.realtime.emitSignalToUser(userId, { type: 'wallet_changed' })
      }
      return
    }

    if (type === 'order_session_updated') {
      const orderSessionId = payload?.orderSessionId
      const venueId = payload?.venueId
      const customerUserId = payload?.customerUserId
      const status = payload?.status
      if (typeof orderSessionId !== 'string' || orderSessionId.length === 0) return

      const snapshot = {
        orderSessionId,
        venueId,
        customerUserId,
        status,
      }

      if (typeof customerUserId === 'string' && customerUserId.length > 0) {
        this.realtime.emitSignalToUser(customerUserId, { type: 'order_session_updated' })
      }
      if (typeof venueId === 'string' && venueId.length > 0) {
        this.realtime.emitSignalToVenue(venueId, { type: 'order_session_updated' })
      }
      this.realtime.emitOrderSessionSnapshot(orderSessionId, snapshot)
      return
    }

    throw new Error(`Unhandled outbox event type: ${type}`)
  }
}
