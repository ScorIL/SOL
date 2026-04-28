import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { BullModule } from '@nestjs/bullmq'
import { HealthController } from './health.controller'
import { DebugController } from './debug.controller'
import { RealtimeGateway } from './realtime.gateway'
import { loadEnv } from '../env'
import { OutboxModule } from './outbox/outbox.module'
import { InfraModule } from './infra.module'
import { LedgerModule } from './ledger/ledger.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRoot({
      connection: (() => {
        const env = loadEnv(process.env)
        return { host: env.REDIS_HOST, port: env.REDIS_PORT }
      })(),
    }),
    InfraModule,
    LedgerModule,
    OutboxModule,
  ],
  controllers: [HealthController, DebugController],
  providers: [RealtimeGateway],
})
export class AppModule {}
