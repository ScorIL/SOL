import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type { Pool } from 'pg'
import { AuditAction } from '../audit/audit.actions'
import { AuditService } from '../audit/audit.service'
import type { AuthContext } from '../authz/authz.types'
import { AuthorizationService } from '../authz/authorization.service'
import { DomainTxService } from '../domain/domain-tx.service'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { PG_POOL } from '../tokens'
import { insertTierRules, listTierRulesWithUsage } from './offer-tier.repository'
import { parseOptionalOfferLimit, type OfferTierRuleInput } from './offer-tier-rules'
import type { OfferRow } from './offer.types'

@Injectable()
export class VenueOfferService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(DomainTxService) private readonly domainTx: DomainTxService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(AuthorizationService) private readonly authz: AuthorizationService,
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
  ) {}

  async createDraft(
    auth: AuthContext,
    venueId: string,
    body: {
      title: string
      description?: string
      budgetTotalMinor?: number | null
      maxTotalClaims?: number | null
      tierRules: OfferTierRuleInput[]
    },
  ): Promise<OfferRow> {
    const trimmedVenueId = venueId.trim()
    if (!trimmedVenueId) throw new BadRequestException('venueId required')
    if (!(await this.authz.canAccessVenue(auth, trimmedVenueId))) {
      throw new ForbiddenException('Venue access required')
    }

    const title = body.title.trim()
    if (!title) throw new BadRequestException('title required')

    const tierRules = body.tierRules
    if (tierRules.length === 0) throw new BadRequestException('tierRules required')

    let budgetTotal: number | null = null
    try {
      const parsed = parseOptionalOfferLimit(body.budgetTotalMinor, 'budgetTotalMinor')
      if (parsed !== undefined) budgetTotal = parsed
    } catch (e: unknown) {
      throw new BadRequestException(e instanceof Error ? e.message : 'invalid budgetTotalMinor')
    }

    let maxTotalClaims: number | null = null
    try {
      const parsed = parseOptionalOfferLimit(body.maxTotalClaims, 'maxTotalClaims')
      if (parsed !== undefined) maxTotalClaims = parsed
    } catch (e: unknown) {
      throw new BadRequestException(e instanceof Error ? e.message : 'invalid maxTotalClaims')
    }

    const visible = this.dataScopePolicy.visibleRowScopes(auth)

    return this.domainTx.run(async (client) => {
      const venueRes = await client.query<{ data_scope: string; currency: string }>(
        `SELECT data_scope, currency FROM venue WHERE id = $1 AND data_scope = ANY($2::text[]) LIMIT 1`,
        [trimmedVenueId, visible],
      )
      const venue = venueRes.rows[0]
      if (!venue) throw new NotFoundException('venue not found')

      const r = await client.query<OfferRow>(
        `INSERT INTO offer(
           venue_id, title, description, status, data_scope,
           min_customer_tier, budget_cap_minor, budget_total_minor, budget_committed_minor,
           max_total_claims
         )
         VALUES ($1, $2, $3, 'draft', $4, 0, NULL, $5, 0, $6)
         RETURNING id, venue_id, title, description, status, min_customer_tier, budget_cap_minor,
                   budget_total_minor, budget_committed_minor, max_total_claims,
                   data_scope, created_at, updated_at`,
        [
          trimmedVenueId,
          title,
          body.description?.trim() || null,
          venue.data_scope,
          budgetTotal,
          maxTotalClaims,
        ],
      )
      const offer = r.rows[0]!
      await insertTierRules(client, offer.id, tierRules)

      const tier_rules = await listTierRulesWithUsage(client, offer.id)
      const withRules = { ...offer, tier_rules }

      await this.audit.record(client, this.audit.resolveContext(), {
        action: AuditAction.OfferCreated,
        links: [
          { entityType: 'offer', entityId: offer.id, linkRole: 'subject' },
          { entityType: 'venue', entityId: trimmedVenueId, linkRole: 'venue' },
        ],
        before: null,
        after: offerSnapshot(withRules, tierRules),
      })
      return withRules
    })
  }

  async publish(auth: AuthContext, offerId: string): Promise<OfferRow> {
    const visible = this.dataScopePolicy.visibleRowScopes(auth)

    return this.domainTx.run(async (client) => {
      const beforeRes = await client.query<OfferRow>(
        `SELECT o.id, o.venue_id, o.title, o.description, o.status, o.min_customer_tier,
                o.budget_cap_minor, o.budget_total_minor, o.budget_committed_minor,
                o.max_total_claims, o.data_scope, o.created_at, o.updated_at
         FROM offer o
         JOIN venue v ON v.id = o.venue_id
         WHERE o.id = $1 AND o.data_scope = ANY($2::text[]) AND v.data_scope = ANY($2::text[])
         LIMIT 1`,
        [offerId, visible],
      )
      const before = beforeRes.rows[0]
      if (!before) throw new NotFoundException('offer not found')
      if (!(await this.authz.canAccessVenue(auth, before.venue_id))) {
        throw new ForbiddenException('Venue access required')
      }
      if (before.status !== 'draft') {
        throw new BadRequestException('only draft offers can be published')
      }

      const rules = await client.query<{ n: string }>(
        `SELECT COUNT(*)::text AS n FROM offer_tier_rule WHERE offer_id = $1`,
        [offerId],
      )
      if (Number(rules.rows[0]?.n ?? 0) === 0) {
        throw new BadRequestException('offer must have at least one tier rule before publish')
      }

      const r = await client.query<OfferRow>(
        `UPDATE offer SET status = 'published', updated_at = now() WHERE id = $1
         RETURNING id, venue_id, title, description, status, min_customer_tier, budget_cap_minor,
                   budget_total_minor, budget_committed_minor, max_total_claims,
                   data_scope, created_at, updated_at`,
        [offerId],
      )
      const after = r.rows[0]!
      const tier_rules = await listTierRulesWithUsage(client, offerId)
      const withRules = { ...after, tier_rules }

      await this.audit.record(client, this.audit.resolveContext(), {
        action: AuditAction.OfferPublished,
        links: [{ entityType: 'offer', entityId: offerId, linkRole: 'subject' }],
        before: offerSnapshot(before),
        after: offerSnapshot(withRules),
      })
      return withRules
    })
  }
}

function offerSnapshot(
  row: OfferRow,
  tierRules?: OfferTierRuleInput[],
): Record<string, unknown> {
  return {
    id: row.id,
    venueId: row.venue_id,
    title: row.title,
    description: row.description,
    status: row.status,
    maxTotalClaims: row.max_total_claims,
    budgetTotalMinor: row.budget_total_minor,
    budgetCommittedMinor: row.budget_committed_minor,
    tierRules:
      tierRules ??
      row.tier_rules?.map((r) => ({
        customerTier: r.customer_tier,
        maxClaims: r.max_claims,
        maxBudgetMinor: r.max_budget_minor,
        compensationMinor: r.compensation_minor,
        claimsUsed: r.claims_used,
        tierBudgetUsed: r.tier_budget_used,
      })),
    dataScope: row.data_scope,
  }
}
