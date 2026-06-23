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

/** Default fractional digits when currency catalog is not loaded (RUB/USD/EUR). */
export const DEFAULT_MINOR_UNITS = 2

export function formatMoneyMinor(
  amountMinor: number,
  currency: CurrencyCode,
  opts?: Readonly<{ locale?: string; minorUnits?: number }>,
): string {
  if (!Number.isInteger(amountMinor)) {
    throw new Error('formatMoneyMinor: amountMinor must be integer')
  }
  const code = currency.toUpperCase()
  const minorUnits = opts?.minorUnits ?? DEFAULT_MINOR_UNITS
  const major = amountMinor / 10 ** minorUnits
  const locale = opts?.locale ?? 'en'
  return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(major)
}

export function formatLimit(value: number | null | undefined, suffix = ''): string {
  if (value == null) return `∞${suffix}`
  return `${value}${suffix}`
}
