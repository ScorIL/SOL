import { Global, Module } from '@nestjs/common'
import { InfraModule } from '../infra.module'
import { FeatureFlagsService } from './feature-flags.service'

@Global()
@Module({
  imports: [InfraModule],
  providers: [FeatureFlagsService],
  exports: [FeatureFlagsService],
})
export class FeatureFlagsModule {}
