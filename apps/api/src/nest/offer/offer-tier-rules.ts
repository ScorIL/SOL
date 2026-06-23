export type OfferTierRuleInput = Readonly<{
  customerTier: number
  compensationMinor: number
  maxClaims?: number | null
  maxBudgetMinor?: number | null
}>

export type OfferTierRuleRow = Readonly<{
  offer_id: string
  customer_tier: number
  max_claims: number | null
  max_budget_minor: number | null
  compensation_minor: number
}>

function parseOptionalPositiveInt(
  value: unknown,
  field: string,
): number | null | undefined {
  if (value === undefined || value === null || value === '') return null
  const n = Number(value)
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`${field} must be a positive integer or null`)
  }
  return n
}

export function parseTierRules(raw: unknown): OfferTierRuleInput[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('tierRules must be a non-empty array')
  }
  const seen = new Set<number>()
  const rules: OfferTierRuleInput[] = []
  for (const item of raw) {
    if (item == null || typeof item !== 'object') throw new Error('invalid tier rule')
    const o = item as Record<string, unknown>
    const customerTier = Number(o.customerTier)
    const compensationMinor = Number(o.compensationMinor)
    if (!Number.isInteger(customerTier) || customerTier < 0) {
      throw new Error('customerTier must be a non-negative integer')
    }
    if (!Number.isInteger(compensationMinor) || compensationMinor <= 0) {
      throw new Error('compensationMinor must be a positive integer')
    }
    const maxClaims = parseOptionalPositiveInt(o.maxClaims, 'maxClaims')
    const maxBudgetMinor = parseOptionalPositiveInt(o.maxBudgetMinor, 'maxBudgetMinor')
    if (seen.has(customerTier)) throw new Error(`duplicate customerTier ${customerTier}`)
    seen.add(customerTier)
    rules.push({
      customerTier,
      compensationMinor,
      maxClaims: maxClaims ?? null,
      maxBudgetMinor: maxBudgetMinor ?? null,
    })
  }
  return rules
}

export function parseOptionalOfferLimit(
  value: unknown,
  field: string,
): number | null | undefined {
  return parseOptionalPositiveInt(value, field)
}
