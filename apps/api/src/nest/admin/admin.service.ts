import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import type { Pool } from 'pg'
import { assertIanaTimezone } from '@sol/shared'
import { PG_POOL } from '../tokens'

@Injectable()
export class AdminService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async assertLocaleEnabled(code: string) {
    const r = await this.pool.query<{ ok: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM locale_catalog WHERE code = $1 AND enabled = true) as ok`,
      [code],
    )
    if (!r.rows[0]?.ok) throw new BadRequestException(`Unknown or disabled locale: ${code}`)
  }

  async assertCurrencyEnabled(code: string) {
    const r = await this.pool.query<{ ok: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM currency_catalog WHERE code = $1 AND enabled = true) as ok`,
      [code],
    )
    if (!r.rows[0]?.ok) throw new BadRequestException(`Unknown or disabled currency: ${code}`)
  }

  assertTimezone(tz: string) {
    try {
      assertIanaTimezone(tz)
    } catch {
      throw new BadRequestException('timezone must be IANA, e.g. Europe/Moscow')
    }
  }

  async assertUserExists(userId: string) {
    const r = await this.pool.query<{ ok: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM app_user WHERE id = $1) as ok`,
      [userId],
    )
    if (!r.rows[0]?.ok) throw new BadRequestException('user not found')
  }

  async assertVenueExists(venueId: string) {
    const r = await this.pool.query<{ ok: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM venue WHERE id = $1) as ok`,
      [venueId],
    )
    if (!r.rows[0]?.ok) throw new BadRequestException('venue not found')
  }
}
