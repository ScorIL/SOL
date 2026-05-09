import { Module } from '@nestjs/common'
import { InfraModule } from '../infra.module'
import { AuthorizationService } from './authorization.service'
import { PostgresAuthorizationService } from './postgres-authorization.service'

@Module({
  imports: [InfraModule],
  providers: [
    PostgresAuthorizationService,
    {
      provide: AuthorizationService,
      useExisting: PostgresAuthorizationService,
    },
  ],
  exports: [AuthorizationService],
})
export class AuthzModule {}
