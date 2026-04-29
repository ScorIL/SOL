import { Controller, Get, Param, UseGuards } from '@nestjs/common'
import type { Pool } from 'pg'
import { Inject } from '@nestjs/common'
import { PG_POOL } from '../tokens'
import { DebugAuthGuard } from '../authn/debug-auth.guard'
import { OrderSessionAccessGuard } from '../authz/authz-http.guards'

@Controller('/order-sessions')
@UseGuards(DebugAuthGuard)
export class OrderSessionController {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  @Get('/:orderSessionId')
  @UseGuards(OrderSessionAccessGuard)
  async getOrderSession(@Param('orderSessionId') orderSessionId: string) {
    const res = await this.pool.query(
      `SELECT id, customer_user_id, venue_id, status, currency, created_at, updated_at
       FROM order_session
       WHERE id = $1
       LIMIT 1`,
      [orderSessionId],
    )
    return res.rows[0] ?? null
  }
}
