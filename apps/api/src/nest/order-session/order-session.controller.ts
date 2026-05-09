import { Controller, Get, Inject, Param, Req, UseGuards } from '@nestjs/common'
import type { Pool } from 'pg'
import type { Request } from 'express'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { PG_POOL } from '../tokens'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import type { AuthContext } from '../authz/authz.types'
import { OrderSessionAccessGuard } from '../authz/authz-http.guards'

@Controller('/order-sessions')
@UseGuards(JwtAuthGuard)
export class OrderSessionController {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
  ) {}

  @Get('/:orderSessionId')
  @UseGuards(OrderSessionAccessGuard)
  async getOrderSession(@Req() req: Request, @Param('orderSessionId') orderSessionId: string) {
    const auth = req.auth as AuthContext
    const visible = this.dataScopePolicy.visibleRowScopes(auth)
    const res = await this.pool.query(
      `SELECT id, customer_user_id, venue_id, status, currency, created_at, updated_at, data_scope
       FROM order_session
       WHERE id = $1 AND data_scope = ANY($2::text[])
       LIMIT 1`,
      [orderSessionId, visible],
    )
    return res.rows[0] ?? null
  }
}
