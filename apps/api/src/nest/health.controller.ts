import { Controller, Get } from '@nestjs/common'
import { FeatureFlagsService } from './features/feature-flags.service'

@Controller()
export class HealthController {
  constructor(private readonly featureFlags: FeatureFlagsService) {}

  @Get('/health')
  health() {
    return {
      ok: true,
      deploymentTier: this.featureFlags.getDeploymentTier(),
    }
  }
}
