export function limitLabel(value: number | null | undefined, suffix = ''): string {
  if (value == null) return `∞${suffix}`
  return `${value}${suffix}`
}

export function tierRuleLabel(r: {
  customer_tier: number
  max_claims: number | null
  max_budget_minor: number | null
  compensation_minor: number
  claims_used: number
  tier_budget_used: number
}): string {
  const claims =
    r.max_claims == null ? `claims ${r.claims_used}/∞` : `claims ${r.claims_used}/${r.max_claims}`
  const budget =
    r.max_budget_minor == null
      ? `budget ${r.tier_budget_used}/∞`
      : `budget ${r.tier_budget_used}/${r.max_budget_minor}`
  return `T${r.customer_tier} @${r.compensation_minor} · ${claims} · ${budget}`
}
