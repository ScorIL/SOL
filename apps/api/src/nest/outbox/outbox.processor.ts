import { Processor, WorkerHost } from '@nestjs/bullmq'
import { Injectable, Logger } from '@nestjs/common'
import type { Job } from 'bullmq'
import { OutboxService } from './outbox.service'
import { RealtimeGateway } from '../realtime.gateway'
import type { OutboxRow } from './outbox.types'
import type { PoolClient } from 'pg'

@Injectable()
@Processor('outbox')
export class OutboxProcessor extends WorkerHost {
  private readonly logger = new Logger(OutboxProcessor.name)

  constructor(
    private readonly outbox: OutboxService,
    private readonly realtime: RealtimeGateway,
  ) {
    super()
  }

  async process(job: Job): Promise<void> {
    if (job.name !== 'scan') return

    // One scan processes a small batch.
    const limit = 50

    // IMPORTANT: claimPendingBatch uses row locks. We run the whole batch in a single
    // transaction to hold locks until rows are marked published/failed.
    await this.outbox.withTx(async (c) => {
      const rows = await this.outbox.claimPendingBatch(c, limit)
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
    // MVP: implement only the events we already produce.
    if (type === 'wallet_ledger_posted') {
      const userId = payload?.userId
      if (typeof userId === 'string' && userId.length > 0) {
        this.realtime.emitSignalToUser(userId, { type: 'wallet_changed' })
      }
      return
    }

    // Unknown event types are treated as failures so we can see them and add handlers.
    throw new Error(`Unhandled outbox event type: ${type}`)
  }
}

