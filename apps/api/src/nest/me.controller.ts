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
  async me(@Req() req: Request) {
    const auth = req.auth as AuthContext
    const userRes = await this.pool.query<{
      customer_tier: number
      locale: string
      currency: string
    }>(
      `SELECT customer_tier, locale, currency FROM app_user WHERE id = $1 LIMIT 1`,
      [auth.userId],
    )
    const user = userRes.rows[0]
    return {
      userId: auth.userId,
      role: auth.role,
      dataScope: auth.dataScope,
      customerTier: user?.customer_tier ?? 0,
      locale: user?.locale ?? 'ru',
      currency: user?.currency ?? 'RUB',
    }
  }

  @Get('/me/wallet')
  async wallet(@Req() req: Request) {
    const auth = req.auth as AuthContext
    const balances = await this.pool.query<{ currency: string; amount_minor: string }>(
      `SELECT currency, COALESCE(SUM(amount_minor), 0)::text AS amount_minor
       FROM wallet_ledger WHERE user_id = $1
       GROUP BY currency ORDER BY currency`,
      [auth.userId],
    )
    return {
      balances: balances.rows.map((r) => ({
        currency: r.currency,
        amountMinor: Number(r.amount_minor),
      })),
    }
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
