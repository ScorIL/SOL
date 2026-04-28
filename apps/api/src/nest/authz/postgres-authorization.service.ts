import { Inject, Injectable } from '@nestjs/common'
import type { Pool } from 'pg'
import { PG_POOL } from '../tokens'
import type { AuthContext, ParsedRoom } from './authz.types'
import { AuthorizationService } from './authorization.service'

@Injectable()
export class PostgresAuthorizationService extends AuthorizationService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    super()
  }

  async canJoinRoom(auth: AuthContext, room: ParsedRoom): Promise<boolean> {
    if (room.kind === 'user') {
      return room.id === auth.userId
    }

    if (room.kind === 'venue') {
      return await this.canAccessVenue(auth, room.id)
    }

    if (room.kind === 'order') {
      return await this.canAccessOrder(auth, room.id)
    }

    return false
  }

  private async canAccessVenue(auth: AuthContext, venueId: string): Promise<boolean> {
    if (auth.role === 'moderator') return false

    // owner can access own venue
    const ownerRes = await this.pool.query<{ ok: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM venue v WHERE v.id = $1 AND v.owner_user_id = $2) as ok`,
      [venueId, auth.userId],
    )
    if (ownerRes.rows[0]?.ok) return true

    // staff can access if assignment active now
    const staffRes = await this.pool.query<{ ok: boolean }>(
      `
        SELECT EXISTS(
          SELECT 1
          FROM venue_staff_assignment a
          WHERE a.venue_id = $1
            AND a.user_id = $2
            AND a.active_from <= now()
            AND (a.active_to IS NULL OR a.active_to > now())
        ) as ok
      `,
      [venueId, auth.userId],
    )
    return Boolean(staffRes.rows[0]?.ok)
  }

  private async canAccessOrder(auth: AuthContext, orderSessionId: string): Promise<boolean> {
    // customer can access own order
    const customerRes = await this.pool.query<{ ok: boolean; venue_id: string | null }>(
      `
        SELECT
          (os.customer_user_id = $2) as ok,
          os.venue_id as venue_id
        FROM order_session os
        WHERE os.id = $1
        LIMIT 1
      `,
      [orderSessionId, auth.userId],
    )
    const row = customerRes.rows[0]
    if (!row) return false
    if (row.ok) return true

    // staff/owner can access order if they can access the venue
    if (!row.venue_id) return false
    return await this.canAccessVenue(auth, row.venue_id)
  }
}
