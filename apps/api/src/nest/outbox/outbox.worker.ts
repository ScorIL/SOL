import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Worker } from 'bullmq'
import type { Job } from 'bullmq'
import { loadEnv } from '../../env'
import { OutboxService } from './outbox.service'
import { RealtimeGateway } from '../realtime.gateway'
import type { OutboxRow } from './outbox.types'
import type { PoolClient } from 'pg'

@Injectable()
export class OutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxWorker.name)
  private worker: Worker | undefined

  constructor(
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(RealtimeGateway) private readonly realtime: RealtimeGateway,
  ) {}

  async onModuleInit() {
    const env = loadEnv(process.env)
    this.logger.log(
      `outbox injected: ${Boolean(this.outbox)} realtime injected: ${Boolean(this.realtime)}`,
    )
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
      this.logger.error(`job failed id=${job?.id} name=${job?.name}`, err as any)
    })
    this.logger.log('outbox worker started')
  }

  async onModuleDestroy() {
    await this.worker?.close()
  }

  private async scanOnce() {
    const limit = 50
    await this.outbox.withTx(async (c) => {
      const rows = await this.outbox.claimPendingBatch(c, limit)
      if (rows.length > 0) {
        this.logger.log(`outbox claimed ${rows.length} row(s)`)
      }
      for (const row of rows) {
        await this.processOne(c, row)
      }
    })
  }

  private async processOne(client: PoolClient, row: OutboxRow) {
    try {
      await this.dispatch(row.type, row.payload)
      await this.outbox.markPublished(client, row.id)
    } catch (e) {
      this.logger.error(`outbox failed id=${row.id} type=${row.type}`, e as any)
      await this.outbox.markFailed(client, row.id, e)
    }
  }

  private async dispatch(type: string, payload: any) {
    if (type === 'wallet_ledger_posted') {
      const userId = payload?.userId
      if (typeof userId === 'string' && userId.length > 0) {
        this.realtime.emitSignalToUser(userId, { type: 'wallet_changed' })
      }
      return
    }

    throw new Error(`Unhandled outbox event type: ${type}`)
  }
}
