import { Inject, Injectable } from '@nestjs/common'
import type { Pool } from 'pg'
import type { DeploymentTier } from '@sol/shared'
import { loadEnv } from '../../env'
import { PG_POOL } from '../tokens'
import { parseFeatureFlagsEnv } from './parse-feature-flags-env'

@Injectable()
export class FeatureFlagsService {
  private readonly env = loadEnv(process.env)
  private readonly envDefaults: Record<string, boolean>
  private dbCache: { at: number; map: Record<string, boolean> } | null = null

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    this.envDefaults = parseFeatureFlagsEnv(this.env.FEATURE_FLAGS)
  }

  getDeploymentTier(): DeploymentTier {
    return this.env.SOL_DEPLOYMENT_TIER
  }

  async isEnabled(flagKey: string): Promise<boolean> {
    const dbMap = await this.loadDbFlagsMerged()
    if (Object.prototype.hasOwnProperty.call(dbMap, flagKey)) return dbMap[flagKey]!
    if (Object.prototype.hasOwnProperty.call(this.envDefaults, flagKey)) return this.envDefaults[flagKey]!
    return false
  }

  /** Resolved map: DB overrides env defaults; keys only from env+DB union. */
  async snapshot(): Promise<{
    deploymentTier: DeploymentTier
    defaults: Record<string, boolean>
    effective: Record<string, boolean>
  }> {
    const db = await this.loadDbFlagsMerged()
    const effective: Record<string, boolean> = { ...this.envDefaults, ...db }
    return { deploymentTier: this.getDeploymentTier(), defaults: this.envDefaults, effective }
  }

  private async loadDbFlagsMerged(): Promise<Record<string, boolean>> {
    const ttlMs = 5000
    const now = Date.now()
    if (this.dbCache && now - this.dbCache.at < ttlMs) return this.dbCache.map

    const r = await this.pool.query<{ key: string; enabled: boolean }>('SELECT key, enabled FROM feature_flag')
    const map: Record<string, boolean> = {}
    for (const row of r.rows) map[row.key] = row.enabled
    this.dbCache = { at: now, map }
    return map
  }
}
