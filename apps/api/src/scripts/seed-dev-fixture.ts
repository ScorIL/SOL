import path from 'node:path'
import { SignJWT } from 'jose'
import { TextEncoder } from 'node:util'
import { createPgPool } from '../db'
import { hydrateProcessEnvFromFiles, loadEnv } from '../env'
import type { UserRole } from '../nest/authz/authz.types'

const DEMO_VENUE_NAME = 'SOL Demo Cafe'
const DEMO_OFFER_TITLE = 'Tier slots promo'

/** Minor units in venue currency: $50 → 5000, total budget $300 → 30000. Omit limits = unlimited at that level. */
const DEMO_TIER_RULES = [
  { customerTier: 5, maxClaims: 5, maxBudgetMinor: null, compensationMinor: 5000 },
  { customerTier: 4, maxClaims: 5, maxBudgetMinor: null, compensationMinor: 6000 },
  { customerTier: 1, maxClaims: 3, maxBudgetMinor: null, compensationMinor: 10000 },
] as const

async function mintJwt(
  env: ReturnType<typeof loadEnv>,
  userId: string,
  role: UserRole,
  dataScope: 'real' | 'qa' | 'dev' = 'real',
): Promise<string> {
  if (!env.JWT_SECRET) throw new Error('JWT_SECRET is required')
  const secret = new TextEncoder().encode(env.JWT_SECRET)
  return new SignJWT({ role, sol_ds: dataScope })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('7d')
    .setIssuer(env.JWT_ISSUER ?? 'sol')
    .setAudience(env.JWT_AUDIENCE ?? 'sol')
    .sign(secret)
}

async function ensureUser(
  pool: ReturnType<typeof createPgPool>,
  role: UserRole,
): Promise<string> {
  const tag = `seed-dev:${role}`
  const existing = await pool.query<{ id: string }>(
    `SELECT id FROM app_user WHERE role = $1 AND locale = 'ru' AND currency = 'RUB'
     ORDER BY created_at LIMIT 1`,
    [role],
  )
  if (existing.rows[0]?.id) return existing.rows[0].id

  const created = await pool.query<{ id: string }>(
    `INSERT INTO app_user(role, locale, currency, data_scope)
     VALUES ($1, 'ru', 'RUB', 'real') RETURNING id`,
    [role],
  )
  process.stderr.write(`Created ${role} user ${created.rows[0]!.id} (${tag})\n`)
  return created.rows[0]!.id
}

/** Idempotent demo venue + staff for client/venue app testing. */
async function main() {
  hydrateProcessEnvFromFiles(path.join(__dirname, '../..'))
  const env = loadEnv(process.env)
  if (!env.JWT_SECRET) throw new Error('JWT_SECRET is required')

  const pool = createPgPool(env)

  const customerId = await ensureUser(pool, 'customer')
  await pool.query(`UPDATE app_user SET customer_tier = 1 WHERE id = $1`, [customerId])
  const ownerId = await ensureUser(pool, 'venue_owner')
  const staffId = await ensureUser(pool, 'venue_staff')

  let venueId: string
  const venueRow = await pool.query<{ id: string }>(
    `SELECT id FROM venue WHERE name = $1 LIMIT 1`,
    [DEMO_VENUE_NAME],
  )
  if (venueRow.rows[0]?.id) {
    venueId = venueRow.rows[0].id
    process.stderr.write(`Using existing venue "${DEMO_VENUE_NAME}" ${venueId}\n`)
  } else {
    const created = await pool.query<{ id: string }>(
      `INSERT INTO venue(owner_user_id, name, timezone, currency, data_scope)
       VALUES ($1, $2, 'Europe/Moscow', 'RUB', 'real') RETURNING id`,
      [ownerId, DEMO_VENUE_NAME],
    )
    venueId = created.rows[0]!.id
    process.stderr.write(`Created venue "${DEMO_VENUE_NAME}" ${venueId}\n`)
  }

  const staffLink = await pool.query<{ id: string }>(
    `SELECT id FROM venue_staff_assignment WHERE user_id = $1 AND venue_id = $2 LIMIT 1`,
    [staffId, venueId],
  )
  if (staffLink.rows.length === 0) {
    await pool.query(
      `INSERT INTO venue_staff_assignment(user_id, venue_id, role, active_from, active_to)
       VALUES ($1, $2, 'admin', now() - interval '1 day', now() + interval '30 days')`,
      [staffId, venueId],
    )
    process.stderr.write(`Linked staff ${staffId} → venue ${venueId}\n`)
  }

  let demoOfferId: string
  const existingOffer = await pool.query<{ id: string }>(
    `SELECT id FROM offer WHERE venue_id = $1 AND title = $2 LIMIT 1`,
    [venueId, DEMO_OFFER_TITLE],
  )
  if (existingOffer.rows[0]?.id) {
    demoOfferId = existingOffer.rows[0].id
    await pool.query(
      `UPDATE offer SET status = 'published', budget_total_minor = 30000, budget_committed_minor = 0,
         max_total_claims = NULL, updated_at = now()
       WHERE id = $1`,
      [demoOfferId],
    )
  } else {
    const createdOffer = await pool.query<{ id: string }>(
      `INSERT INTO offer(venue_id, title, description, status, data_scope, budget_total_minor, budget_committed_minor, max_total_claims)
       VALUES ($1, $2,
         'Per-tier slots optional; offer capped at $300 total budget (minor units).',
         'published', 'real', 30000, 0, NULL)
       RETURNING id`,
      [venueId, DEMO_OFFER_TITLE],
    )
    demoOfferId = createdOffer.rows[0]!.id
    process.stderr.write(`Created published offer ${demoOfferId}\n`)
  }

  await pool.query(`DELETE FROM offer_tier_rule WHERE offer_id = $1`, [demoOfferId])
  for (const rule of DEMO_TIER_RULES) {
    await pool.query(
      `INSERT INTO offer_tier_rule(offer_id, customer_tier, max_claims, max_budget_minor, compensation_minor)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        demoOfferId,
        rule.customerTier,
        rule.maxClaims,
        rule.maxBudgetMinor,
        rule.compensationMinor,
      ],
    )
  }
  process.stderr.write(`Tier rules: T5×5@5000, T4×5@6000, T1×3@10000; budget 30000 minor\n`)

  const customerJwt = await mintJwt(env, customerId, 'customer')
  const staffJwt = await mintJwt(env, staffId, 'venue_staff')
  const ownerJwt = await mintJwt(env, ownerId, 'venue_owner')

  process.stderr.write('\n--- Dev fixture ---\n')
  process.stderr.write(`Venue: ${venueId} (${DEMO_VENUE_NAME})\n`)
  process.stderr.write(`Customer: ${customerId} → client app Account tab\n`)
  process.stderr.write(`Staff:    ${staffId} → venue app Account tab\n`)
  process.stderr.write(`Owner:    ${ownerId}\n\n`)

  process.stdout.write(
    JSON.stringify(
      {
        venueId,
        venueName: DEMO_VENUE_NAME,
        demoOfferId,
        customerUserId: customerId,
        staffUserId: staffId,
        ownerUserId: ownerId,
        tokens: { customer: customerJwt, staff: staffJwt, owner: ownerJwt },
      },
      null,
      2,
    ) + '\n',
  )

  await pool.end()
}

main().catch((err) => {
  const msg = err instanceof Error ? `${err.stack ?? err.message}` : String(err)
  process.stderr.write(msg + '\n')
  process.exit(1)
})
