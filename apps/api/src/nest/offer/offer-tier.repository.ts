// audit:exempt tier rule rows are inserted only inside DomainTx flows that audit the parent offer
import type { PoolClient } from 'pg'
import type { OfferTierRuleInput, OfferTierRuleRow } from './offer-tier-rules'

export async function insertTierRules(
  client: PoolClient,
  offerId: string,
  rules: OfferTierRuleInput[],
): Promise<void> {
  for (const rule of rules) {
    await client.query(
      `INSERT INTO offer_tier_rule(
         offer_id, customer_tier, max_claims, max_budget_minor, compensation_minor
       )
       VALUES ($1, $2, $3, $4, $5)`,
      [
        offerId,
        rule.customerTier,
        rule.maxClaims ?? null,
        rule.maxBudgetMinor ?? null,
        rule.compensationMinor,
      ],
    )
  }
}

export async function listTierRules(
  client: PoolClient,
  offerId: string,
): Promise<OfferTierRuleRow[]> {
  const r = await client.query<OfferTierRuleRow>(
    `SELECT offer_id, customer_tier, max_claims, max_budget_minor, compensation_minor
     FROM offer_tier_rule WHERE offer_id = $1 ORDER BY customer_tier DESC`,
    [offerId],
  )
  return r.rows
}

export type TierRuleWithUsage = Readonly<{
  customer_tier: number
  max_claims: number | null
  max_budget_minor: number | null
  compensation_minor: number
  claims_used: number
  tier_budget_used: number
}>

export async function listTierRulesWithUsage(
  pool: { query: PoolClient['query'] },
  offerId: string,
): Promise<TierRuleWithUsage[]> {
  const r = await pool.query<TierRuleWithUsage>(
    `SELECT r.customer_tier, r.max_claims, r.max_budget_minor, r.compensation_minor,
            (
              SELECT COUNT(*)::int FROM offer_claim c
              WHERE c.offer_id = r.offer_id
                AND c.customer_tier = r.customer_tier
                AND c.status IN ('claimed', 'activated')
            ) AS claims_used,
            (
              SELECT COALESCE(SUM(c.compensation_minor), 0)::int FROM offer_claim c
              WHERE c.offer_id = r.offer_id
                AND c.customer_tier = r.customer_tier
                AND c.status IN ('claimed', 'activated')
            ) AS tier_budget_used
     FROM offer_tier_rule r
     WHERE r.offer_id = $1
     ORDER BY r.customer_tier DESC`,
    [offerId],
  )
  return r.rows
}
