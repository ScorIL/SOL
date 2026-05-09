import { Controller, Get, Inject, Param, Req, UseGuards } from '@nestjs/common'
import type { Pool } from 'pg'
import type { Request } from 'express'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { PG_POOL } from '../tokens'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import type { AuthContext } from '../authz/authz.types'
import { VenueAccessGuard } from '../authz/authz-http.guards'

@Controller('/venues')
@UseGuards(JwtAuthGuard)
export class VenueController {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly dataScopePolicy: DataScopePolicyService,
  ) {}

  @Get('/:venueId')
  @UseGuards(VenueAccessGuard)
  async getVenue(@Req() req: Request, @Param('venueId') venueId: string) {
    const auth = req.auth as AuthContext
    const visible = this.dataScopePolicy.visibleRowScopes(auth)
    const res = await this.pool.query(
      `SELECT id, name, timezone, currency, owner_user_id, data_scope
       FROM venue
       WHERE id = $1 AND data_scope = ANY($2::text[])
       LIMIT 1`,
      [venueId, visible],
    )
    return res.rows[0] ?? null
  }
}
