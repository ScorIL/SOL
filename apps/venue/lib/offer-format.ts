import { formatLimit, formatMoneyMinor } from '@sol/shared'

export { formatLimit as limitLabel }

export function tierRuleSummary(r: {
  customer_tier: number
  max_claims: number | null
  max_budget_minor: number | null
  compensation_minor: number
  claims_used: number
  tier_budget_used: number
}, currency = 'RUB'): string {
  const claims =
    r.max_claims == null ? `${r.claims_used}/∞` : `${r.claims_used}/${r.max_claims}`
  return `T${r.customer_tier} ${formatMoneyMinor(r.compensation_minor, currency)} (${claims})`
}

/** @deprecated use tierRuleSummary */
export function tierRuleLabel(r: Parameters<typeof tierRuleSummary>[0]): string {
  const claims =
    r.max_claims == null ? `claims ${r.claims_used}/∞` : `claims ${r.claims_used}/${r.max_claims}`
  const budget =
    r.max_budget_minor == null
      ? `budget ${r.tier_budget_used}/∞`
      : `budget ${r.tier_budget_used}/${r.max_budget_minor}`
  return `T${r.customer_tier} @${r.compensation_minor} · ${claims} · ${budget}`
}
