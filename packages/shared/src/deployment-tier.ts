/** Ordered row labels: each API `SOL_DEPLOYMENT_TIER` sees this prefix (e.g. `qa` sees prod+staging+qa). */
export const DeploymentOrdered = ['production', 'staging', 'qa', 'development'] as const

export type DeploymentTier = (typeof DeploymentOrdered)[number]

const rank: Record<DeploymentTier, number> = {
  production: 0,
  staging: 1,
  qa: 2,
  development: 3,
}

/** Tiers an API running as `deploymentTier` may load (inclusive of stricter tiers). */
export function visibleDeploymentTiers(deploymentTier: DeploymentTier): DeploymentTier[] {
  const i = DeploymentOrdered.indexOf(deploymentTier)
  if (i === -1) throw new Error(`Unknown deployment tier: ${String(deploymentTier)}`)
  return DeploymentOrdered.slice(0, i + 1)
}

/** Whether a row tagged with `entityTier` may be returned in API running as `deploymentTier`. */
export function isEntityDeploymentVisible(
  entityTier: DeploymentTier,
  deploymentTier: DeploymentTier,
): boolean {
  return rank[entityTier] <= rank[deploymentTier]
}
