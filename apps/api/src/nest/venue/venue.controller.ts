import { Controller, Get, Param, UseGuards } from '@nestjs/common'
import type { Pool } from 'pg'
import { Inject } from '@nestjs/common'
import { PG_POOL } from '../tokens'
import { DebugAuthGuard } from '../authn/debug-auth.guard'
import { VenueAccessGuard } from '../authz/authz-http.guards'

@Controller('/venues')
@UseGuards(DebugAuthGuard)
export class VenueController {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  @Get('/:venueId')
  @UseGuards(VenueAccessGuard)
  async getVenue(@Param('venueId') venueId: string) {
    const res = await this.pool.query(
      `SELECT id, name, timezone, currency, owner_user_id FROM venue WHERE id = $1 LIMIT 1`,
      [venueId],
    )
    return res.rows[0] ?? null
  }
}
