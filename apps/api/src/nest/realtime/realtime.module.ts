import { Module } from '@nestjs/common'
import { RealtimeGateway } from '../realtime.gateway'
import { AuthzModule } from '../authz/authz.module'

@Module({
  imports: [AuthzModule],
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
