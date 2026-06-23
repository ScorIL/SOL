import { Inject, Injectable } from '@nestjs/common'
import type { Pool } from 'pg'
import type { AuthContext } from '../authz/authz.types'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { PG_POOL } from '../tokens'
import { listTierRulesWithUsage } from './offer-tier.repository'
import type { OfferRow } from './offer.types'

export type DiscoveredOfferRow = OfferRow & {
  venue_name: string
  venue_currency: string
  venue_timezone?: string
  total_claims_used: number
}

@Injectable()
export class OfferDiscoveryService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
  ) {}

  async listPublished(
    auth: AuthContext,
    opts: { limit: number; offset: number; timezone?: string; openNow?: boolean },
  ): Promise<DiscoveredOfferRow[]> {
    const visible = this.dataScopePolicy.visibleRowScopes(auth)
    const timezone = opts.timezone?.trim() || null

    const res = await this.pool.query<DiscoveredOfferRow>(
      `
        SELECT
          o.id,
          o.venue_id,
          v.name AS venue_name,
          v.currency AS venue_currency,
          v.timezone AS venue_timezone,
          o.title,
          o.description,
          o.status,
          o.min_customer_tier,
          o.budget_cap_minor,
          o.budget_total_minor,
          o.budget_committed_minor,
          o.max_total_claims,
          o.data_scope,
          o.created_at,
          o.updated_at
        FROM offer o
        INNER JOIN venue v ON v.id = o.venue_id
        WHERE o.status = 'published'
          AND v.data_scope = ANY($1::text[])
          AND o.data_scope = ANY($1::text[])
          AND ($4::text IS NULL OR v.timezone = $4)
          AND (
            $5::boolean IS NOT TRUE
            OR (
              EXTRACT(HOUR FROM (now() AT TIME ZONE v.timezone)) >= 8
              AND EXTRACT(HOUR FROM (now() AT TIME ZONE v.timezone)) < 22
            )
          )
        ORDER BY o.created_at DESC
        LIMIT $2 OFFSET $3
      `,
      [visible, opts.limit, opts.offset, timezone, opts.openNow === true],
    )

    return Promise.all(
      res.rows.map(async (o) => {
        const tier_rules = await listTierRulesWithUsage(this.pool, o.id)
        const totalRes = await this.pool.query<{ n: string }>(
          `SELECT COUNT(*)::text AS n FROM offer_claim
           WHERE offer_id = $1 AND status IN ('claimed', 'activated')`,
          [o.id],
        )
        return {
          ...o,
          tier_rules,
          total_claims_used: Number(totalRes.rows[0]?.n ?? 0),
        }
      }),
    )
  }
}
