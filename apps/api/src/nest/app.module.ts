import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { BullModule } from '@nestjs/bullmq'
import { HealthController } from './health.controller'
import { DebugController } from './debug.controller'
import { loadEnv } from '../env'
import { OutboxModule } from './outbox/outbox.module'
import { InfraModule } from './infra.module'
import { LedgerModule } from './ledger/ledger.module'
import { RealtimeModule } from './realtime/realtime.module'
import { AuthzModule } from './authz/authz.module'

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
    AuthzModule,
    RealtimeModule,
    OutboxModule,
  ],
  controllers: [HealthController, DebugController],
  providers: [],
})
export class AppModule {}
