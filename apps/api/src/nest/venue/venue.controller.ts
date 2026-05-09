import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common'
import type { Pool } from 'pg'
import type { Request } from 'express'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { PG_POOL } from '../tokens'
import { JwtAuthGuard } from '../authn/jwt-http.guard'
import type { AuthContext } from '../authz/authz.types'
import { AuthorizationService } from '../authz/authorization.service'
import { VenueAccessGuard } from '../authz/authz-http.guards'
import { parseLimitOffset } from '../pagination'

@Controller('/venues')
@UseGuards(JwtAuthGuard)
export class VenueController {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
    @Inject(AuthorizationService) private readonly authz: AuthorizationService,
  ) {}

  @Get()
  async listVenues(
    @Req() req: Request,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string,
  ) {
    const auth = req.auth as AuthContext
    const visible = this.dataScopePolicy.visibleRowScopes(auth)
    const { limit, offset } = parseLimitOffset(limitRaw, offsetRaw)

    const res = await this.pool.query(
      `SELECT id, name, timezone, currency, owner_user_id, data_scope, created_at
       FROM venue
       WHERE data_scope = ANY($1::text[])
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [visible, limit, offset],
    )
    return res.rows
  }

  /** Published offers visible for this JWT + venue/offer data_scope. */
  @Get(':venueId/offers')
  async listVenueOffers(
    @Req() req: Request,
    @Param('venueId') venueId: string,
    @Query('limit') limitRaw?: string,
    @Query('offset') offsetRaw?: string,
    @Query('status') statusFilter?: string,
  ) {
    if (!venueId.trim()) throw new BadRequestException('venueId required')
    const auth = req.auth as AuthContext
    const visible = this.dataScopePolicy.visibleRowScopes(auth)
    const { limit, offset } = parseLimitOffset(limitRaw, offsetRaw)

    const raw = statusFilter?.trim()?.toLowerCase()
    let status = raw === '' || raw === undefined ? 'published' : raw
    if (!['published', 'draft', 'archived'].includes(status)) {
      throw new BadRequestException('status must be published, draft, or archived')
    }

    if (auth.role === 'customer') {
      status = 'published'
    } else if (status !== 'published') {
      if (!(await this.authz.canAccessVenue(auth, venueId.trim()))) {
        throw new ForbiddenException('Listing non-published offers requires venue access')
      }
    }

    const res = await this.pool.query(
      `
        SELECT
          o.id,
          o.venue_id,
          o.title,
          o.status,
          o.data_scope,
          o.created_at,
          o.updated_at
        FROM offer o
        INNER JOIN venue v ON v.id = o.venue_id
        WHERE o.venue_id = $1::uuid
          AND v.data_scope = ANY($2::text[])
          AND o.data_scope = ANY($2::text[])
          AND o.status = $5
        ORDER BY o.created_at DESC
        LIMIT $3 OFFSET $4
      `,
      [venueId.trim(), visible, limit, offset, status],
    )

    return res.rows
  }

  @Get(':venueId')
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
