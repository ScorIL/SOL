import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import path from 'node:path'

import { createPgPool } from '../src/db'
import { loadEnv } from '../src/env'
import { runMigrations } from '../src/migrations/migrator'
import { AuditService } from '../src/nest/audit/audit.service'
import type { AuthContext } from '../src/nest/authz/authz.types'
import { DomainTxService } from '../src/nest/domain/domain-tx.service'
import { DataScopePolicyService } from '../src/nest/features/data-scope-policy.service'
import { OfferClaimService } from '../src/nest/offer/offer-claim.service'
import { insertTierRules } from '../src/nest/offer/offer-tier.repository'
import { OrderSessionService } from '../src/nest/order-session/order-session.service'
import { PostgresAuthorizationService } from '../src/nest/authz/postgres-authorization.service'
import { testLedgerService } from './test-ledger'

const env = loadEnv({
  ...process.env,
  POSTGRES_PORT: process.env.POSTGRES_PORT ?? '5332',
  POSTGRES_DB: process.env.POSTGRES_DB ?? 'sol_test',
})

function authCtx(userId: string): AuthContext {
  return { userId, role: 'customer', dataScope: 'real' }
}

describe('offer tier slots and budget', () => {
  const pool = createPgPool(env)
  const audit = new AuditService(pool)
  const ledger = testLedgerService(pool)
  const authz = new PostgresAuthorizationService(pool, new DataScopePolicyService())
  const orders = new OrderSessionService(
    pool,
    new DomainTxService(pool),
    audit,
    authz,
    new DataScopePolicyService(),
    ledger,
  )
  const claims = new OfferClaimService(
    pool,
    new DomainTxService(pool),
    audit,
    new DataScopePolicyService(),
    orders,
  )

  beforeAll(async () => {
    await runMigrations(pool, path.resolve(__dirname, '../migrations'))
  })

  beforeEach(async () => {
    await pool.query(`
      TRUNCATE entity_audit_link, entity_audit_event, event_outbox,
        offer_tier_rule, offer_claim, offer, venue_staff_assignment, order_session, venue, app_user, wallet_ledger
      RESTART IDENTITY CASCADE
    `)
  })

  async function seedOffer(opts: {
    budgetTotalMinor: number | null
    maxTotalClaims?: number | null
    tierRules: ReadonlyArray<{
      customerTier: number
      compensationMinor: number
      maxClaims?: number | null
      maxBudgetMinor?: number | null
    }>
  }) {
    const owner = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency) VALUES ('venue_owner','ru','USD') RETURNING id`,
      )
    ).rows[0]!.id
    const venueId = (
      await pool.query<{ id: string }>(
        `INSERT INTO venue(owner_user_id, name, timezone, currency)
         VALUES ($1,'cafe','UTC','USD') RETURNING id`,
        [owner],
      )
    ).rows[0]!.id
    const offerId = (
      await pool.query<{ id: string }>(
        `INSERT INTO offer(venue_id, title, status, budget_total_minor, budget_committed_minor, max_total_claims)
         VALUES ($1,'Promo','published',$2,0,$3) RETURNING id`,
        [venueId, opts.budgetTotalMinor, opts.maxTotalClaims ?? null],
      )
    ).rows[0]!.id
    const client = await pool.connect()
    try {
      await insertTierRules(client, offerId, [...opts.tierRules])
    } finally {
      client.release()
    }
    return { offerId, venueId }
  }

  it('allows claim when tier slot and budget available', async () => {
    const { offerId } = await seedOffer({
      budgetTotalMinor: null,
      tierRules: [{ customerTier: 5, maxClaims: 5, compensationMinor: 5000 }],
    })
    const t5 = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier)
         VALUES ('customer','en','USD',5) RETURNING id`,
      )
    ).rows[0]!.id

    const claim = await claims.claim(authCtx(t5), offerId)
    expect(claim.customer_tier).toBe(5)
    expect(claim.compensation_minor).toBe(5000)
  })

  it('rejects claim when tier maxClaims slot full', async () => {
    const { offerId } = await seedOffer({
      budgetTotalMinor: null,
      tierRules: [{ customerTier: 1, maxClaims: 3, compensationMinor: 1000 }],
    })
    const ids = []
    for (let i = 0; i < 4; i++) {
      ids.push(
        (
          await pool.query<{ id: string }>(
            `INSERT INTO app_user(role, locale, currency, customer_tier)
             VALUES ('customer','en','USD',1) RETURNING id`,
          )
        ).rows[0]!.id,
      )
    }
    await claims.claim(authCtx(ids[0]!), offerId)
    await claims.claim(authCtx(ids[1]!), offerId)
    await claims.claim(authCtx(ids[2]!), offerId)
    await expect(claims.claim(authCtx(ids[3]!), offerId)).rejects.toThrow(/slot is full/)
  })

  it('rejects claim when offer total budget exhausted', async () => {
    const { offerId } = await seedOffer({
      budgetTotalMinor: 30_000,
      tierRules: [
        { customerTier: 5, maxClaims: 5, compensationMinor: 5000 },
        { customerTier: 4, compensationMinor: 6000 },
      ],
    })
    const tier5Users = []
    for (let i = 0; i < 5; i++) {
      tier5Users.push(
        (
          await pool.query<{ id: string }>(
            `INSERT INTO app_user(role, locale, currency, customer_tier)
             VALUES ('customer','en','USD',5) RETURNING id`,
          )
        ).rows[0]!.id,
      )
    }
    for (const id of tier5Users) {
      await claims.claim(authCtx(id), offerId)
    }
    const tier4 = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier)
         VALUES ('customer','en','USD',4) RETURNING id`,
      )
    ).rows[0]!.id
    await expect(claims.claim(authCtx(tier4), offerId)).rejects.toThrow(/Offer budget exhausted/)
  })

  it('rejects claim when offer maxTotalClaims reached', async () => {
    const { offerId } = await seedOffer({
      budgetTotalMinor: null,
      maxTotalClaims: 2,
      tierRules: [{ customerTier: 1, compensationMinor: 1000 }],
    })
    const a = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('customer','en','USD',1) RETURNING id`,
      )
    ).rows[0]!.id
    const b = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('customer','en','USD',1) RETURNING id`,
      )
    ).rows[0]!.id
    const c = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('customer','en','USD',1) RETURNING id`,
      )
    ).rows[0]!.id
    await claims.claim(authCtx(a), offerId)
    await claims.claim(authCtx(b), offerId)
    await expect(claims.claim(authCtx(c), offerId)).rejects.toThrow(/claim cap reached/)
  })

  it('rejects claim when tier maxBudgetMinor exhausted', async () => {
    const { offerId } = await seedOffer({
      budgetTotalMinor: null,
      tierRules: [{ customerTier: 2, maxBudgetMinor: 15_000, compensationMinor: 10_000 }],
    })
    const u1 = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('customer','en','USD',2) RETURNING id`,
      )
    ).rows[0]!.id
    const u2 = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('customer','en','USD',2) RETURNING id`,
      )
    ).rows[0]!.id
    await claims.claim(authCtx(u1), offerId)
    await expect(claims.claim(authCtx(u2), offerId)).rejects.toThrow(/Tier 2 budget exhausted/)
  })

  it('rejects claim when customer tier has no rule', async () => {
    const { offerId } = await seedOffer({
      budgetTotalMinor: null,
      tierRules: [{ customerTier: 5, compensationMinor: 5000 }],
    })
    const t2 = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('customer','en','USD',2) RETURNING id`,
      )
    ).rows[0]!.id
    await expect(claims.claim(authCtx(t2), offerId)).rejects.toThrow(/No offer slot/)
  })
})
