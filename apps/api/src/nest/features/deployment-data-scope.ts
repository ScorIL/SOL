import type { DeploymentTier } from '@sol/shared'
import { visibleDeploymentTiers } from '@sol/shared'

/** Row labels in DB (`venue.deployment_tier`, …) visible to this API instance. */
export function deploymentDataTiersVisibleToApi(apiTier: DeploymentTier): DeploymentTier[] {
  return visibleDeploymentTiers(apiTier)
}
