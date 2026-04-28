import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { InfraModule } from '../infra.module'
import { OutboxService } from './outbox.service'
import { OutboxPublisher } from './outbox.publisher'
import { OutboxWorker } from './outbox.worker'
import { RealtimeModule } from '../realtime/realtime.module'

@Module({
  imports: [
    InfraModule,
    RealtimeModule,
    BullModule.registerQueue({
      name: 'outbox',
    }),
  ],
  providers: [OutboxService, OutboxPublisher, OutboxWorker],
  exports: [OutboxPublisher],
})
export class OutboxModule {}
