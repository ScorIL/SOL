import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import type { Pool, PoolClient } from 'pg'
import { AuditAction } from '../audit/audit.actions'
import { AuditService } from '../audit/audit.service'
import type { AuthContext } from '../authz/authz.types'
import { DomainTxService } from '../domain/domain-tx.service'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { PG_POOL } from '../tokens'
import type { OfferClaimRow } from './offer.types'
import { OrderSessionService, type OrderSessionRow } from '../order-session/order-session.service'

type TierRuleForClaim = Readonly<{
  max_claims: number | null
  max_budget_minor: number | null
  compensation_minor: number
}>

@Injectable()
export class OfferClaimService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(DomainTxService) private readonly domainTx: DomainTxService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
    @Inject(OrderSessionService) private readonly orders: OrderSessionService,
  ) {}

  async claim(auth: AuthContext, offerId: string): Promise<OfferClaimRow> {
    if (auth.role !== 'customer') {
      throw new ForbiddenException('Only customers can claim offers')
    }

    const visible = this.dataScopePolicy.visibleRowScopes(auth)
    const trimmedOfferId = offerId.trim()
    if (!trimmedOfferId) throw new BadRequestException('offerId required')

    try {
      return await this.domainTx.run(async (client) => {
        await assertOfferPublishedVisible(client, trimmedOfferId, visible)

        const userRes = await client.query<{ customer_tier: number }>(
          `SELECT customer_tier FROM app_user WHERE id = $1 LIMIT 1`,
          [auth.userId],
        )
        const customerTier = userRes.rows[0]?.customer_tier ?? 0

        const ruleRes = await client.query<TierRuleForClaim>(
          `SELECT max_claims, max_budget_minor, compensation_minor FROM offer_tier_rule
           WHERE offer_id = $1 AND customer_tier = $2 LIMIT 1`,
          [trimmedOfferId, customerTier],
        )
        const rule = ruleRes.rows[0]
        if (!rule) {
          throw new ForbiddenException(
            `No offer slot for customer tier ${customerTier}. Check published tier rules.`,
          )
        }

        const offerRes = await client.query<{
          max_total_claims: number | null
          budget_total_minor: number | null
          budget_committed_minor: number
          currency: string
        }>(
          `SELECT o.max_total_claims, o.budget_total_minor, o.budget_committed_minor, v.currency
           FROM offer o
           INNER JOIN venue v ON v.id = o.venue_id
           WHERE o.id = $1
           FOR UPDATE OF o`,
          [trimmedOfferId],
        )
        const offer = offerRes.rows[0]
        if (!offer) throw new NotFoundException('offer not found')

        const compensation = rule.compensation_minor

        if (offer.max_total_claims != null) {
          const totalRes = await client.query<{ n: string }>(
            `SELECT COUNT(*)::text AS n FROM offer_claim
             WHERE offer_id = $1 AND status IN ('claimed', 'activated')`,
            [trimmedOfferId],
          )
          const totalUsed = Number(totalRes.rows[0]?.n ?? 0)
          if (totalUsed >= offer.max_total_claims) {
            throw new BadRequestException(
              `Offer claim cap reached (${offer.max_total_claims} max total)`,
            )
          }
        }

        if (rule.max_claims != null) {
          const usedRes = await client.query<{ n: string }>(
            `SELECT COUNT(*)::text AS n FROM offer_claim
             WHERE offer_id = $1 AND customer_tier = $2 AND status IN ('claimed', 'activated')`,
            [trimmedOfferId, customerTier],
          )
          const used = Number(usedRes.rows[0]?.n ?? 0)
          if (used >= rule.max_claims) {
            throw new BadRequestException(
              `Tier ${customerTier} slot is full (${rule.max_claims} max)`,
            )
          }
        }

        if (rule.max_budget_minor != null) {
          const tierBudgetRes = await client.query<{ s: string }>(
            `SELECT COALESCE(SUM(compensation_minor), 0)::text AS s FROM offer_claim
             WHERE offer_id = $1 AND customer_tier = $2 AND status IN ('claimed', 'activated')`,
            [trimmedOfferId, customerTier],
          )
          const tierUsed = Number(tierBudgetRes.rows[0]?.s ?? 0)
          if (tierUsed + compensation > rule.max_budget_minor) {
            throw new BadRequestException(
              `Tier ${customerTier} budget exhausted (${tierUsed}/${rule.max_budget_minor} committed)`,
            )
          }
        }

        if (offer.budget_total_minor != null) {
          const nextCommitted = offer.budget_committed_minor + compensation
          if (nextCommitted > offer.budget_total_minor) {
            throw new BadRequestException(
              `Offer budget exhausted (${offer.budget_committed_minor}/${offer.budget_total_minor} committed)`,
            )
          }
          await client.query(
            `UPDATE offer SET budget_committed_minor = $2, updated_at = now() WHERE id = $1`,
            [trimmedOfferId, nextCommitted],
          )
        }

        const r = await client.query<OfferClaimRow>(
          `INSERT INTO offer_claim(
             offer_id, customer_user_id, status, customer_tier, compensation_minor, currency
           )
           VALUES ($1, $2, 'claimed', $3, $4, $5)
           RETURNING id, offer_id, customer_user_id, customer_tier, compensation_minor, currency,
                     status, order_session_id, created_at, updated_at`,
          [trimmedOfferId, auth.userId, customerTier, compensation, offer.currency],
        )
        const claim = r.rows[0]!

        await this.audit.record(client, this.audit.resolveContext(), {
          action: AuditAction.OfferClaimed,
          links: [
            { entityType: 'offer_claim', entityId: claim.id, linkRole: 'subject' },
            { entityType: 'offer', entityId: trimmedOfferId, linkRole: 'offer' },
            { entityType: 'app_user', entityId: auth.userId, linkRole: 'customer' },
          ],
          before: null,
          after: claimSnapshot(claim),
        })
        return claim
      })
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code
      if (code === '23505') {
        throw new BadRequestException('You already have an active claim for this offer')
      }
      throw e
    }
  }

  async activate(auth: AuthContext, claimId: string): Promise<OrderSessionRow> {
    if (auth.role !== 'customer') {
      throw new ForbiddenException('Only customers can activate offers')
    }
    return this.orders.createFromOfferClaim(auth, claimId.trim())
  }

  async cancel(auth: AuthContext, claimId: string): Promise<OfferClaimRow> {
    if (auth.role !== 'customer') {
      throw new ForbiddenException('Only customers can cancel their claims')
    }
    const trimmed = claimId.trim()
    if (!trimmed) throw new BadRequestException('claimId required')

    return this.domainTx.run(async (client) => {
      const claimRes = await client.query<OfferClaimRow>(
        `SELECT id, offer_id, customer_user_id, customer_tier, compensation_minor, currency,
                status, order_session_id, created_at, updated_at
         FROM offer_claim WHERE id = $1 AND customer_user_id = $2
         FOR UPDATE`,
        [trimmed, auth.userId],
      )
      const before = claimRes.rows[0]
      if (!before) throw new NotFoundException('offer claim not found')
      if (before.status !== 'claimed') {
        throw new BadRequestException('only claimed (not yet activated) offers can be cancelled')
      }

      const compensation = before.compensation_minor ?? 0
      if (compensation > 0) {
        const offerRes = await client.query<{ budget_committed_minor: number }>(
          `SELECT budget_committed_minor FROM offer WHERE id = $1 FOR UPDATE`,
          [before.offer_id],
        )
        const offer = offerRes.rows[0]
        if (offer) {
          const nextCommitted = Math.max(0, offer.budget_committed_minor - compensation)
          await client.query(
            `UPDATE offer SET budget_committed_minor = $2, updated_at = now() WHERE id = $1`,
            [before.offer_id, nextCommitted],
          )
        }
      }

      const r = await client.query<OfferClaimRow>(
        `UPDATE offer_claim SET status = 'cancelled', updated_at = now() WHERE id = $1
         RETURNING id, offer_id, customer_user_id, customer_tier, compensation_minor, currency,
                   status, order_session_id, created_at, updated_at`,
        [trimmed],
      )
      const after = r.rows[0]!

      await this.audit.record(client, this.audit.resolveContext(), {
        action: AuditAction.OfferClaimCancelled,
        links: [
          { entityType: 'offer_claim', entityId: after.id, linkRole: 'subject' },
          { entityType: 'offer', entityId: after.offer_id, linkRole: 'offer' },
        ],
        before: claimSnapshot(before),
        after: claimSnapshot(after),
      })
      return after
    })
  }
}

async function assertOfferPublishedVisible(
  client: PoolClient,
  offerId: string,
  visible: string[],
): Promise<void> {
  const r = await client.query<{ id: string }>(
    `SELECT o.id
     FROM offer o
     INNER JOIN venue v ON v.id = o.venue_id
     WHERE o.id = $1
       AND o.status = 'published'
       AND v.data_scope = ANY($2::text[])
       AND o.data_scope = ANY($2::text[])
     LIMIT 1`,
    [offerId, visible],
  )
  if (!r.rows[0]) throw new NotFoundException('published offer not found')
}

function claimSnapshot(row: OfferClaimRow): Record<string, unknown> {
  return {
    id: row.id,
    offerId: row.offer_id,
    customerUserId: row.customer_user_id,
    customerTier: row.customer_tier,
    compensationMinor: row.compensation_minor,
    currency: row.currency,
    status: row.status,
    orderSessionId: row.order_session_id,
  }
}
