import { Inject, Injectable } from '@nestjs/common'
import type { Pool } from 'pg'
import {
  DashboardWidgetCatalog,
  type AdminCapabilities,
  widgetRequiredGrants,
} from '@sol/shared'
import { DataScopePolicyService } from '../features/data-scope-policy.service'
import { PG_POOL } from '../tokens'
import type { AuthContext, ParsedRoom } from './authz.types'
import { AuthorizationService } from './authorization.service'
import { hasAllGrants, hasGrant, resolveCmsGrants } from './cms-grants'

@Injectable()
export class PostgresAuthorizationService extends AuthorizationService {
  private grantCache = new Map<string, { at: number; grants: Set<string> | null }>()
  private static CACHE_MS = 30_000

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(DataScopePolicyService) private readonly dataScopePolicy: DataScopePolicyService,
  ) {
    super()
  }

  private async grantsFor(auth: AuthContext): Promise<Set<string> | null> {
    const now = Date.now()
    const cached = this.grantCache.get(auth.userId)
    if (cached && now - cached.at < PostgresAuthorizationService.CACHE_MS) {
      return cached.grants
    }
    const grants = await resolveCmsGrants(this.pool, auth.userId)
    this.grantCache.set(auth.userId, { at: now, grants })
    return grants
  }

  invalidateCmsGrantCache(userId: string) {
    this.grantCache.delete(userId)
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

    const visible = this.dataScopePolicy.visibleRowScopes(auth)

    const ownerRes = await this.pool.query<{ ok: boolean }>(
      `SELECT EXISTS(
         SELECT 1 FROM venue v
         WHERE v.id = $1 AND v.owner_user_id = $2
           AND v.data_scope = ANY($3::text[])
       ) as ok`,
      [venueId, auth.userId, visible],
    )
    if (ownerRes.rows[0]?.ok) return true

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
            AND v.data_scope = ANY($3::text[])
        ) as ok
      `,
      [venueId, auth.userId, visible],
    )
    return Boolean(staffRes.rows[0]?.ok)
  }

  async canAccessOrderSession(auth: AuthContext, orderSessionId: string): Promise<boolean> {
    const visible = this.dataScopePolicy.visibleRowScopes(auth)

    const customerRes = await this.pool.query<{ ok: boolean; venue_id: string | null }>(
      `
        SELECT
          (os.customer_user_id = $2) as ok,
          os.venue_id as venue_id
        FROM order_session os
        WHERE os.id = $1
          AND os.data_scope = ANY($3::text[])
        LIMIT 1
      `,
      [orderSessionId, auth.userId, visible],
    )
    const row = customerRes.rows[0]
    if (!row) return false
    if (row.ok) return true

    if (!row.venue_id) return false
    return await this.canAccessVenue(auth, row.venue_id)
  }

  async canAccessCms(auth: AuthContext): Promise<boolean> {
    const grants = await this.grantsFor(auth)
    return grants !== null
  }

  async canAdminListUsers(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'users:read')
  }

  async canAdminWriteUsers(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'users:write')
  }

  async canAdminListVenues(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'venues:read')
  }

  async canAdminWriteVenues(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'venues:write')
  }

  async canAdminListOffers(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'offers:read')
  }

  async canAdminWriteOffers(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'offers:write')
  }

  async canAdminPublishOffer(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'offers:publish')
  }

  async canAdminListCatalogs(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'catalog:read')
  }

  async canAdminWriteCatalogs(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'catalog:write')
  }

  async canManageCmsAccess(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'cms:access:manage')
  }

  async canAdminReadAudit(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'audit:read')
  }

  async canAdminMintJwt(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'jwt:mint')
  }

  async canViewDashboard(auth: AuthContext): Promise<boolean> {
    return hasGrant(await this.grantsFor(auth), 'dashboard:read')
  }

  async canViewDashboardWidget(auth: AuthContext, widgetId: string): Promise<boolean> {
    if (!(await this.canViewDashboard(auth))) return false
    const required = widgetRequiredGrants(widgetId)
    if (required.length === 0) return false
    return hasAllGrants(await this.grantsFor(auth), required)
  }

  async getAdminCapabilities(auth: AuthContext): Promise<AdminCapabilities> {
    const [
      cmsAccess,
      dashboard,
      listUsers,
      writeUsers,
      listVenues,
      writeVenues,
      listOffers,
      writeOffers,
      publishOffer,
      listCatalogs,
      writeCatalogs,
      readAudit,
      mintJwt,
      cmsAccessManage,
    ] = await Promise.all([
      this.canAccessCms(auth),
      this.canViewDashboard(auth),
      this.canAdminListUsers(auth),
      this.canAdminWriteUsers(auth),
      this.canAdminListVenues(auth),
      this.canAdminWriteVenues(auth),
      this.canAdminListOffers(auth),
      this.canAdminWriteOffers(auth),
      this.canAdminPublishOffer(auth),
      this.canAdminListCatalogs(auth),
      this.canAdminWriteCatalogs(auth),
      this.canAdminReadAudit(auth),
      this.canAdminMintJwt(auth),
      this.canManageCmsAccess(auth),
    ])

    const allowedWidgetIds: string[] = []
    for (const w of DashboardWidgetCatalog) {
      if (await this.canViewDashboardWidget(auth, w.id)) {
        allowedWidgetIds.push(w.id)
      }
    }

    return {
      cmsAccess,
      dashboard,
      users: { list: listUsers, write: writeUsers },
      venues: { list: listVenues, write: writeVenues },
      offers: { list: listOffers, write: writeOffers, publish: publishOffer },
      catalogs: { list: listCatalogs, write: writeCatalogs },
      audit: { read: readAudit },
      jwtMint: mintJwt,
      cmsAccessManage,
      allowedWidgetIds,
    }
  }
}
