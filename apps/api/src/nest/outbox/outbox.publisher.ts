import { InjectQueue } from '@nestjs/bullmq'
import { Injectable, OnModuleInit } from '@nestjs/common'
import type { Queue } from 'bullmq'

/**
 * Enqueue periodic scan jobs to process pending outbox rows.
 * This keeps the outbox delivery moving even if no HTTP request triggers it.
 */
@Injectable()
export class OutboxPublisher implements OnModuleInit {
  constructor(@InjectQueue('outbox') private readonly queue: Queue) {}

  async onModuleInit() {
    // Dedup by jobId so we don't register repeats on hot reload / multiple instances.
    await this.queue.add(
      'scan',
      {},
      {
        jobId: 'outbox:scan:repeat',
        repeat: { every: 1000 },
        removeOnComplete: true,
        removeOnFail: 100,
      },
    )
  }
}

