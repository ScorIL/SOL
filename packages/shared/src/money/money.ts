export type CurrencyCode = string // ISO 4217, e.g. "RUB", "USD"

/**
 * Monetary value stored in minor units (e.g. cents/kopeks) to avoid float errors.
 */
export type Money = Readonly<{
  amountMinor: number
  currency: CurrencyCode
}>

export function money(amountMinor: number, currency: CurrencyCode): Money {
  if (!Number.isInteger(amountMinor)) {
    throw new Error('Money.amountMinor must be integer (minor units).')
  }
  if (!currency || currency.length !== 3) {
    // Keep it permissive for now but enforce basic shape.
    throw new Error('Money.currency must be 3-letter ISO code.')
  }
  return { amountMinor, currency: currency.toUpperCase() }
}
