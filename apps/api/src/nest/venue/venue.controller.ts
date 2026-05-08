import { Controller, Get, Param, UseGuards } from '@nestjs/common'
import type { Pool } from 'pg'
import { Inject } from '@nestjs/common'
import { deploymentDataTiersVisibleToApi } from '../features/deployment-data-scope'
import { FeatureFlagsService } from '../features/feature-flags.service'
import { PG_POOL } from '../tokens'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import { VenueAccessGuard } from '../authz/authz-http.guards'

@Controller('/venues')
@UseGuards(JwtAuthGuard)
export class VenueController {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly featureFlags: FeatureFlagsService,
  ) {}

  @Get('/:venueId')
  @UseGuards(VenueAccessGuard)
  async getVenue(@Param('venueId') venueId: string) {
    const visible = deploymentDataTiersVisibleToApi(this.featureFlags.getDeploymentTier())
    const res = await this.pool.query(
      `SELECT id, name, timezone, currency, owner_user_id, deployment_tier
       FROM venue
       WHERE id = $1 AND deployment_tier = ANY($2::text[])
       LIMIT 1`,
      [venueId, visible],
    )
    return res.rows[0] ?? null
  }
}
