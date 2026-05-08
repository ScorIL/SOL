import { Module } from '@nestjs/common'
import { InfraModule } from '../infra.module'
import { FeatureFlagsModule } from '../features/feature-flags.module'
import { AuthorizationService } from './authorization.service'
import { PostgresAuthorizationService } from './postgres-authorization.service'

@Module({
  imports: [InfraModule, FeatureFlagsModule],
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
