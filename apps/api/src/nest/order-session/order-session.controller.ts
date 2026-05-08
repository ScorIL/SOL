import { Controller, Get, Param, UseGuards } from '@nestjs/common'
import type { Pool } from 'pg'
import { Inject } from '@nestjs/common'
import { deploymentDataTiersVisibleToApi } from '../features/deployment-data-scope'
import { FeatureFlagsService } from '../features/feature-flags.service'
import { PG_POOL } from '../tokens'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import { OrderSessionAccessGuard } from '../authz/authz-http.guards'

@Controller('/order-sessions')
@UseGuards(JwtAuthGuard)
export class OrderSessionController {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly featureFlags: FeatureFlagsService,
  ) {}

  @Get('/:orderSessionId')
  @UseGuards(OrderSessionAccessGuard)
  async getOrderSession(@Param('orderSessionId') orderSessionId: string) {
    const visible = deploymentDataTiersVisibleToApi(this.featureFlags.getDeploymentTier())
    const res = await this.pool.query(
      `SELECT id, customer_user_id, venue_id, status, currency, created_at, updated_at, deployment_tier
       FROM order_session
       WHERE id = $1 AND deployment_tier = ANY($2::text[])
       LIMIT 1`,
      [orderSessionId, visible],
    )
    return res.rows[0] ?? null
  }
}
