import { Inject, Injectable } from '@nestjs/common'
import type { Pool } from 'pg'
import { deploymentDataTiersVisibleToApi } from '../features/deployment-data-scope'
import { FeatureFlagsService } from '../features/feature-flags.service'
import { PG_POOL } from '../tokens'
import type { AuthContext, ParsedRoom } from './authz.types'
import { AuthorizationService } from './authorization.service'

@Injectable()
export class PostgresAuthorizationService extends AuthorizationService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    private readonly featureFlags: FeatureFlagsService,
  ) {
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
      return await this.canAccessOrderSession(auth, room.id)
    }

    return false
  }

  async canAccessVenue(auth: AuthContext, venueId: string): Promise<boolean> {
    if (auth.role === 'moderator') return false

    const visible = deploymentDataTiersVisibleToApi(this.featureFlags.getDeploymentTier())

    // owner can access own venue (only if this API instance may see that row's data tier)
    const ownerRes = await this.pool.query<{ ok: boolean }>(
      `SELECT EXISTS(
         SELECT 1 FROM venue v
         WHERE v.id = $1 AND v.owner_user_id = $2
           AND v.deployment_tier = ANY($3::text[])
       ) as ok`,
      [venueId, auth.userId, visible],
    )
    if (ownerRes.rows[0]?.ok) return true

    // staff can access if assignment active now
    const staffRes = await this.pool.query<{ ok: boolean }>(
      `
        SELECT EXISTS(
          SELECT 1
          FROM venue_staff_assignment a
          JOIN venue v ON v.id = a.venue_id
          WHERE a.venue_id = $1
            AND a.user_id = $2
            AND a.active_from <= now()
            AND (a.active_to IS NULL OR a.active_to > now())
            AND v.deployment_tier = ANY($3::text[])
        ) as ok
      `,
      [venueId, auth.userId, visible],
    )
    return Boolean(staffRes.rows[0]?.ok)
  }

  async canAccessOrderSession(auth: AuthContext, orderSessionId: string): Promise<boolean> {
    const visible = deploymentDataTiersVisibleToApi(this.featureFlags.getDeploymentTier())

    const customerRes = await this.pool.query<{ ok: boolean; venue_id: string | null }>(
      `
        SELECT
          (os.customer_user_id = $2) as ok,
          os.venue_id as venue_id
        FROM order_session os
        WHERE os.id = $1
          AND os.deployment_tier = ANY($3::text[])
        LIMIT 1
      `,
      [orderSessionId, auth.userId, visible],
    )
    const row = customerRes.rows[0]
    if (!row) return false
    if (row.ok) return true

    // staff/owner can access order if they can access the venue
    if (!row.venue_id) return false
    return await this.canAccessVenue(auth, row.venue_id)
  }
}
