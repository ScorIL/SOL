import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { HealthController } from './health.controller'
import { DebugController } from './debug.controller'
import { RealtimeGateway } from './realtime.gateway'

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [HealthController, DebugController],
  providers: [RealtimeGateway],
})
export class AppModule {}
