import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import path from 'node:path'

import { createPgPool } from '../src/db'
import { loadEnv } from '../src/env'
import { runMigrations } from '../src/migrations/migrator'
import { AuditService } from '../src/nest/audit/audit.service'
import type { AuthContext } from '../src/nest/authz/authz.types'
import { PostgresAuthorizationService } from '../src/nest/authz/postgres-authorization.service'
import { DomainTxService } from '../src/nest/domain/domain-tx.service'
import { DataScopePolicyService } from '../src/nest/features/data-scope-policy.service'
import { OfferClaimService } from '../src/nest/offer/offer-claim.service'
import { insertTierRules } from '../src/nest/offer/offer-tier.repository'
import { OrderSessionService } from '../src/nest/order-session/order-session.service'
import { testLedgerService } from './test-ledger'

const env = loadEnv({
  ...process.env,
  POSTGRES_PORT: process.env.POSTGRES_PORT ?? '5332',
  POSTGRES_DB: process.env.POSTGRES_DB ?? 'sol_test',
})

function authCtx(userId: string, role: AuthContext['role'] = 'customer'): AuthContext {
  return { userId, role, dataScope: 'real' }
}

describe('offer claim flow', () => {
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

  it('claim then activate creates order session', async () => {
    const owner = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('venue_owner','ru','RUB',0) RETURNING id`,
      )
    ).rows[0]!.id
    const customer = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('customer','ru','RUB',1) RETURNING id`,
      )
    ).rows[0]!.id
    const venueId = (
      await pool.query<{ id: string }>(
        `INSERT INTO venue(owner_user_id, name, timezone, currency) VALUES ($1,'cafe','Europe/Moscow','RUB') RETURNING id`,
        [owner],
      )
    ).rows[0]!.id
    const offerId = (
      await pool.query<{ id: string }>(
        `INSERT INTO offer(venue_id, title, status, budget_total_minor) VALUES ($1,'Latte hour','published',NULL) RETURNING id`,
        [venueId],
      )
    ).rows[0]!.id

    const client = await pool.connect()
    try {
      await insertTierRules(client, offerId, [
        { customerTier: 1, maxClaims: 10, compensationMinor: 500 },
      ])
    } finally {
      client.release()
    }

    const claim = await claims.claim(authCtx(customer), offerId)
    expect(claim.status).toBe('claimed')

    const session = await claims.activate(authCtx(customer), claim.id)
    expect(session.status).toBe('created')

    const claimRow = await pool.query<{ status: string; order_session_id: string }>(
      `SELECT status, order_session_id FROM offer_claim WHERE id = $1`,
      [claim.id],
    )
    expect(claimRow.rows[0]?.status).toBe('activated')
    expect(claimRow.rows[0]?.order_session_id).toBe(session.id)
  })

  it('cancel claim releases offer budget and allows re-claim', async () => {
    const owner = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('venue_owner','ru','RUB',0) RETURNING id`,
      )
    ).rows[0]!.id
    const customer = (
      await pool.query<{ id: string }>(
        `INSERT INTO app_user(role, locale, currency, customer_tier) VALUES ('customer','ru','RUB',1) RETURNING id`,
      )
    ).rows[0]!.id
    const venueId = (
      await pool.query<{ id: string }>(
        `INSERT INTO venue(owner_user_id, name, timezone, currency) VALUES ($1,'cafe','Europe/Moscow','RUB') RETURNING id`,
        [owner],
      )
    ).rows[0]!.id
    const offerId = (
      await pool.query<{ id: string }>(
        `INSERT INTO offer(venue_id, title, status, budget_total_minor, budget_committed_minor)
         VALUES ($1,'Promo','published',10000,0) RETURNING id`,
        [venueId],
      )
    ).rows[0]!.id
    const client = await pool.connect()
    try {
      await insertTierRules(client, offerId, [
        { customerTier: 1, maxClaims: 5, compensationMinor: 5000 },
      ])
    } finally {
      client.release()
    }

    const claim = await claims.claim(authCtx(customer), offerId)
    const committed = await pool.query<{ budget_committed_minor: number }>(
      `SELECT budget_committed_minor FROM offer WHERE id = $1`,
      [offerId],
    )
    expect(committed.rows[0]?.budget_committed_minor).toBe(5000)

    await claims.cancel(authCtx(customer), claim.id)
    const afterCancel = await pool.query<{ budget_committed_minor: number }>(
      `SELECT budget_committed_minor FROM offer WHERE id = $1`,
      [offerId],
    )
    expect(afterCancel.rows[0]?.budget_committed_minor).toBe(0)

    const claim2 = await claims.claim(authCtx(customer), offerId)
    expect(claim2.status).toBe('claimed')
  })
})
