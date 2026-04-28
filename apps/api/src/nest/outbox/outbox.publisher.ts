import { InjectQueue } from '@nestjs/bullmq'
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import type { Queue } from 'bullmq'

/**
 * Enqueue periodic scan jobs to process pending outbox rows.
 * This keeps the outbox delivery moving even if no HTTP request triggers it.
 */
@Injectable()
export class OutboxPublisher implements OnModuleInit, OnModuleDestroy {
  constructor(@InjectQueue('outbox') private readonly queue: Queue) {}

  private timer: NodeJS.Timeout | undefined

  async onModuleInit() {
    // eslint-disable-next-line no-console
    // (keep visible in demo runs)
    console.log('[outbox] publisher started')
    // BullMQ repeatable jobs typically rely on additional scheduler components.
    // For MVP we enqueue scan jobs on an interval.
    this.timer = setInterval(() => {
      void this.queue.add(
        'scan',
        {},
        {
          removeOnComplete: true,
          removeOnFail: 100,
        },
      )
    }, 1000)
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer)
  }
}
