import { Global, Module } from '@nestjs/common'
import { InfraModule } from '../infra.module'
import { DataScopePolicyService } from './data-scope-policy.service'
import { FeatureFlagsService } from './feature-flags.service'

@Global()
@Module({
  imports: [InfraModule],
  providers: [FeatureFlagsService, DataScopePolicyService],
  exports: [FeatureFlagsService, DataScopePolicyService],
})
export class FeatureFlagsModule {}
