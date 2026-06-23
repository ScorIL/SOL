import { Controller, Get, Inject, UseGuards } from '@nestjs/common'
import { Req } from '@nestjs/common'
import type { Request } from 'express'
import type { Pool } from 'pg'
import { JwtAuthGuard } from './authn/jwt-http.guard'
import type { AuthContext } from './authz/authz.types'
import { DataScopePolicyService } from './features/data-scope-policy.service'
import { PG_POOL } from './tokens'

@Controller()
@UseGuards(JwtAuthGuard)
export class MeController {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
  ) {}

  @Get('/me')
  me(@Req() req: Request) {
    return { userId: req.auth?.userId, role: req.auth?.role, dataScope: req.auth?.dataScope }
  }

  /** Venues the principal owns or is actively assigned to (venue app offer CRUD). */
  @Get('/me/venues')
  async myVenues(@Req() req: Request) {
    const auth = req.auth as AuthContext
    const visible = this.dataScopePolicy.visibleRowScopes(auth)
    const res = await this.pool.query(
      `
        SELECT DISTINCT v.id, v.name, v.timezone, v.currency, v.data_scope, v.created_at
        FROM venue v
        WHERE v.data_scope = ANY($1::text[])
          AND (
            v.owner_user_id = $2
            OR EXISTS (
              SELECT 1 FROM venue_staff_assignment a
              WHERE a.venue_id = v.id
                AND a.user_id = $2
                AND a.active_from <= now()
                AND (a.active_to IS NULL OR a.active_to > now())
            )
          )
        ORDER BY v.name
      `,
      [visible, auth.userId],
    )
    return res.rows
  }
}
