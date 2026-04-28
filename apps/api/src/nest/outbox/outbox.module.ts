import { Module } from '@nestjs/common'
import { BullModule } from '@nestjs/bullmq'
import { InfraModule } from '../infra.module'
import { OutboxService } from './outbox.service'
import { OutboxPublisher } from './outbox.publisher'
import { OutboxProcessor } from './outbox.processor'

@Module({
  imports: [
    InfraModule,
    BullModule.registerQueue({
      name: 'outbox',
    }),
  ],
  providers: [OutboxService, OutboxPublisher, OutboxProcessor],
  exports: [OutboxPublisher],
})
export class OutboxModule {}

