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
import { AuthorizationService } from '../authz/authorization.service'
import { DomainTxService } from '../domain/domain-tx.service'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { LedgerService } from '../../ledger/ledger.service'
import { PG_POOL } from '../tokens'

export type OrderSessionRow = Readonly<{
  id: string
  customer_user_id: string
  venue_id: string
  venue_name?: string
  status: string
  currency: string
  subtotal_minor: number | null
  discount_minor: number | null
  total_minor: number | null
  paid_by_bonus_minor: number | null
  created_at: string
  updated_at: string
  data_scope: string
}>

@Injectable()
export class OrderSessionService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(DomainTxService) private readonly domainTx: DomainTxService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(AuthorizationService) private readonly authz: AuthorizationService,
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
    @Inject(LedgerService) private readonly ledger: LedgerService,
  ) {}

  async getById(auth: AuthContext, orderSessionId: string): Promise<OrderSessionRow | null> {
    const visible = this.dataScopePolicy.visibleRowScopes(auth)
    const res = await this.pool.query<OrderSessionRow>(
      `SELECT os.id, os.customer_user_id, os.venue_id, v.name AS venue_name,
              os.status, os.currency,
              os.subtotal_minor, os.discount_minor, os.total_minor, os.paid_by_bonus_minor,
              os.created_at, os.updated_at, os.data_scope
       FROM order_session os
       JOIN venue v ON v.id = os.venue_id
       WHERE os.id = $1 AND os.data_scope = ANY($2::text[])
       LIMIT 1`,
      [orderSessionId, visible],
    )
    return res.rows[0] ?? null
  }

  async createFromOfferClaim(auth: AuthContext, offerClaimId: string): Promise<OrderSessionRow> {
    if (auth.role !== 'customer') {
      throw new ForbiddenException('Only customers can activate offers')
    }
    if (!offerClaimId) throw new BadRequestException('offerClaimId required')

    const visible = this.dataScopePolicy.visibleRowScopes(auth)

    return this.domainTx.run(async (client) => {
      const claimRes = await client.query<{
        id: string
        offer_id: string
        customer_user_id: string
        status: string
        order_session_id: string | null
      }>(
        `SELECT id, offer_id, customer_user_id, status, order_session_id
         FROM offer_claim WHERE id = $1 AND customer_user_id = $2 LIMIT 1`,
        [offerClaimId, auth.userId],
      )
      const claim = claimRes.rows[0]
      if (!claim) throw new NotFoundException('offer claim not found')
      if (claim.status !== 'claimed') {
        throw new BadRequestException('offer claim is not in claimed status')
      }
      if (claim.order_session_id) {
        throw new BadRequestException('offer claim already activated')
      }

      const offerRes = await client.query<{
        id: string
        venue_id: string
        status: string
        data_scope: string
      }>(
        `SELECT o.id, o.venue_id, o.status, o.data_scope
         FROM offer o
         INNER JOIN venue v ON v.id = o.venue_id
         WHERE o.id = $1
           AND o.status = 'published'
           AND o.data_scope = ANY($2::text[])
           AND v.data_scope = ANY($2::text[])
         LIMIT 1`,
        [claim.offer_id, visible],
      )
      const offer = offerRes.rows[0]
      if (!offer) throw new NotFoundException('published offer not found')

      const venueRes = await client.query<{
        id: string
        name: string
        currency: string
        data_scope: string
      }>(
        `SELECT id, name, currency, data_scope FROM venue
         WHERE id = $1 AND data_scope = ANY($2::text[])
         LIMIT 1`,
        [offer.venue_id, visible],
      )
      const venue = venueRes.rows[0]
      if (!venue) throw new NotFoundException('venue not found')

      const r = await client.query<OrderSessionRow>(
        `INSERT INTO order_session(
           customer_user_id, venue_id, status, currency, data_scope, offer_id, offer_claim_id
         )
         VALUES ($1, $2, 'created', $3, $4, $5, $6)
         RETURNING id, customer_user_id, venue_id, status, currency,
                   subtotal_minor, discount_minor, total_minor, paid_by_bonus_minor,
                   created_at, updated_at, data_scope`,
        [auth.userId, venue.id, venue.currency, venue.data_scope, offer.id, claim.id],
      )
      const row = { ...r.rows[0]!, venue_name: venue.name }

      await client.query(
        `UPDATE offer_claim
         SET status = 'activated', order_session_id = $2, updated_at = now()
         WHERE id = $1`,
        [claim.id, row.id],
      )

      await this.audit.record(client, this.audit.resolveContext(), {
        action: AuditAction.OfferClaimActivated,
        links: [
          { entityType: 'offer_claim', entityId: claim.id, linkRole: 'subject' },
          { entityType: 'order_session', entityId: row.id, linkRole: 'order_session' },
          { entityType: 'offer', entityId: offer.id, linkRole: 'offer' },
        ],
        before: { status: 'claimed' },
        after: { status: 'activated', orderSessionId: row.id },
      })

      await this.audit.record(client, this.audit.resolveContext(), {
        action: AuditAction.OrderSessionCreated,
        links: [
          { entityType: 'order_session', entityId: row.id, linkRole: 'subject' },
          { entityType: 'app_user', entityId: auth.userId, linkRole: 'customer' },
          { entityType: 'venue', entityId: venue.id, linkRole: 'venue' },
          { entityType: 'offer', entityId: offer.id, linkRole: 'offer' },
        ],
        before: null,
        after: orderSessionSnapshot(row),
      })

      await enqueueOrderSessionOutbox(client, this.audit, row)
      return row
    })
  }

  async confirm(auth: AuthContext, orderSessionId: string): Promise<OrderSessionRow> {
    return this.transition(auth, orderSessionId, 'confirmed', AuditAction.OrderSessionConfirmed, {
      requireVenueStaff: true,
      fromStatus: 'created',
    })
  }

  async cancel(auth: AuthContext, orderSessionId: string): Promise<OrderSessionRow> {
    return this.transition(auth, orderSessionId, 'cancelled', AuditAction.OrderSessionCancelled, {
      fromStatus: 'created',
    })
  }

  private async transition(
    auth: AuthContext,
    orderSessionId: string,
    toStatus: 'confirmed' | 'cancelled',
    auditAction: string,
    opts: { fromStatus: string; requireVenueStaff?: boolean },
  ): Promise<OrderSessionRow> {
    const visible = this.dataScopePolicy.visibleRowScopes(auth)

    return this.domainTx.run(async (client) => {
      const before = await loadOrderSession(client, orderSessionId, visible)
      if (before.status !== opts.fromStatus) {
        throw new BadRequestException(`order session is not ${opts.fromStatus}`)
      }

      const isCustomer = before.customer_user_id === auth.userId
      const canVenue = await this.authz.canAccessVenue(auth, before.venue_id)

      if (opts.requireVenueStaff) {
        if (!canVenue || isCustomer) {
          throw new ForbiddenException('Venue staff required to confirm')
        }
      } else if (!isCustomer && !canVenue) {
        throw new ForbiddenException('Not allowed to cancel this order session')
      }

      const r = await client.query<OrderSessionRow>(
        `UPDATE order_session SET status = $2, updated_at = now() WHERE id = $1
         RETURNING id, customer_user_id, venue_id, status, currency,
                   subtotal_minor, discount_minor, total_minor, paid_by_bonus_minor,
                   created_at, updated_at, data_scope`,
        [orderSessionId, toStatus],
      )
      const after = r.rows[0]!

      if (toStatus === 'confirmed') {
        await payoutOfferCompensation(client, this.ledger, orderSessionId, after.customer_user_id)
      }

      await this.audit.record(client, this.audit.resolveContext(), {
        action: auditAction,
        links: [
          { entityType: 'order_session', entityId: after.id, linkRole: 'subject' },
          { entityType: 'venue', entityId: after.venue_id, linkRole: 'venue' },
        ],
        before: orderSessionSnapshot(before),
        after: orderSessionSnapshot(after),
      })

      await enqueueOrderSessionOutbox(client, this.audit, after)
      if (toStatus === 'confirmed') {
        return loadOrderSession(client, orderSessionId, visible)
      }
      return after
    })
  }
}

function orderSessionSnapshot(row: OrderSessionRow): Record<string, unknown> {
  return {
    id: row.id,
    customerUserId: row.customer_user_id,
    venueId: row.venue_id,
    status: row.status,
    currency: row.currency,
    subtotalMinor: row.subtotal_minor,
    discountMinor: row.discount_minor,
    totalMinor: row.total_minor,
    paidByBonusMinor: row.paid_by_bonus_minor,
    dataScope: row.data_scope,
  }
}

async function loadOrderSession(
  client: PoolClient,
  orderSessionId: string,
  visible: string[],
): Promise<OrderSessionRow> {
  const r = await client.query<OrderSessionRow>(
    `SELECT os.id, os.customer_user_id, os.venue_id, v.name AS venue_name,
            os.status, os.currency,
            os.subtotal_minor, os.discount_minor, os.total_minor, os.paid_by_bonus_minor,
            os.created_at, os.updated_at, os.data_scope
     FROM order_session os
     JOIN venue v ON v.id = os.venue_id
     WHERE os.id = $1 AND os.data_scope = ANY($2::text[])
     LIMIT 1`,
    [orderSessionId, visible],
  )
  if (r.rows.length === 0) throw new NotFoundException()
  return r.rows[0]!
}

async function payoutOfferCompensation(
  client: PoolClient,
  ledger: LedgerService,
  orderSessionId: string,
  customerUserId: string,
): Promise<void> {
  const claimRes = await client.query<{
    compensation_minor: number | null
    currency: string | null
  }>(
    `SELECT c.compensation_minor, c.currency
     FROM order_session os
     JOIN offer_claim c ON c.id = os.offer_claim_id
     WHERE os.id = $1 AND os.customer_user_id = $2
     LIMIT 1`,
    [orderSessionId, customerUserId],
  )
  const claim = claimRes.rows[0]
  if (!claim?.compensation_minor || claim.compensation_minor <= 0) return
  const currency = claim.currency ?? 'RUB'

  await ledger.creditBonusInTx(client, {
    userId: customerUserId,
    currency,
    amountMinor: claim.compensation_minor,
    orderSessionId,
    idempotencyKey: `offer_payout:order_session:${orderSessionId}`,
  })

  await client.query(
    `UPDATE order_session SET paid_by_bonus_minor = $2, updated_at = now() WHERE id = $1`,
    [orderSessionId, claim.compensation_minor],
  )
}

async function enqueueOrderSessionOutbox(
  client: PoolClient,
  audit: AuditService,
  row: OrderSessionRow,
) {
  const ctx = audit.resolveContext()
  const payload = {
    orderSessionId: row.id,
    venueId: row.venue_id,
    customerUserId: row.customer_user_id,
    status: row.status,
    traceId: ctx.traceId,
  }
  const dedupeKey = `order_session_updated:${row.id}:${row.status}`
  await client.query(
    `INSERT INTO event_outbox(type, payload, dedupe_key)
     VALUES ('order_session_updated', $1::jsonb, $2)
     ON CONFLICT (dedupe_key) DO NOTHING`,
    [JSON.stringify(payload), dedupeKey],
  )
}
