/**
 * IANA timezone name like "Europe/Moscow", "America/New_York".
 */
export type IanaTimezone = string

/**
 * Store timestamps in UTC (ISO string) in DB.
 * For offers / venue hours, keep venueTimezone to interpret local time windows.
 */
export type UtcIsoDateTime = string

export function assertIanaTimezone(tz: string): asserts tz is IanaTimezone {
  if (!tz || !tz.includes('/')) {
    throw new Error('Timezone must look like an IANA name, e.g. Europe/Moscow.')
  }
}
