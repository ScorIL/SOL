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
import { VenueController } from './venue/venue.controller'
import { OrderSessionController } from './order-session/order-session.controller'
import { DebugAuthGuard } from './authn/debug-auth.guard'
import { JwtAuthGuard } from './authn/jwt-http.guard'
import { OrderSessionAccessGuard, VenueAccessGuard } from './authz/authz-http.guards'
import { MeController } from './me.controller'
import { InternalController } from './internal.controller'
import { SignatureAuthGuard } from './authn/signature/signature.guard'
import { APP_INTERCEPTOR } from '@nestjs/core'
import { RequestContextInterceptor } from './request-context.interceptor'
import { FeatureFlagsModule } from './features/feature-flags.module'
import { AuditModule } from './audit/audit.module'
import { RequestLoggingInterceptor } from './request-logging.interceptor'
import { ModeratorGuard } from './authz/moderator.guard'
import { AdminModule } from './admin/admin.module'
import { DomainTxModule } from './domain/domain-tx.module'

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
    FeatureFlagsModule,
    AuditModule,
    AdminModule,
    DomainTxModule,
  ],
  controllers: [
    HealthController,
    DebugController,
    VenueController,
    OrderSessionController,
    MeController,
    InternalController,
  ],
  providers: [
    DebugAuthGuard,
    JwtAuthGuard,
    SignatureAuthGuard,
    VenueAccessGuard,
    OrderSessionAccessGuard,
    ModeratorGuard,
    { provide: APP_INTERCEPTOR, useClass: RequestContextInterceptor },
    { provide: APP_INTERCEPTOR, useClass: RequestLoggingInterceptor },
  ],
})
export class AppModule {}
