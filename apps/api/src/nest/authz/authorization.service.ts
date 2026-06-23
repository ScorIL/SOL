import type { AuthContext, ParsedRoom } from './authz.types'
import type { AdminCapabilities } from '@sol/shared'

export type AdminPolicyName =
  | 'canAccessCms'
  | 'canAdminListUsers'
  | 'canAdminWriteUsers'
  | 'canAdminListVenues'
  | 'canAdminWriteVenues'
  | 'canAdminListOffers'
  | 'canAdminWriteOffers'
  | 'canAdminPublishOffer'
  | 'canAdminListCatalogs'
  | 'canAdminWriteCatalogs'
  | 'canManageCmsAccess'
  | 'canAdminReadAudit'
  | 'canAdminMintJwt'
  | 'canViewDashboard'

export abstract class AuthorizationService {
  abstract canJoinRoom(auth: AuthContext, room: ParsedRoom): Promise<boolean>
  abstract canAccessVenue(auth: AuthContext, venueId: string): Promise<boolean>
  abstract canAccessOrderSession(auth: AuthContext, orderSessionId: string): Promise<boolean>

  abstract canAccessCms(auth: AuthContext): Promise<boolean>
  abstract canAdminListUsers(auth: AuthContext): Promise<boolean>
  abstract canAdminWriteUsers(auth: AuthContext): Promise<boolean>
  abstract canAdminListVenues(auth: AuthContext): Promise<boolean>
  abstract canAdminWriteVenues(auth: AuthContext): Promise<boolean>
  abstract canAdminListOffers(auth: AuthContext): Promise<boolean>
  abstract canAdminWriteOffers(auth: AuthContext): Promise<boolean>
  abstract canAdminPublishOffer(auth: AuthContext): Promise<boolean>
  abstract canAdminListCatalogs(auth: AuthContext): Promise<boolean>
  abstract canAdminWriteCatalogs(auth: AuthContext): Promise<boolean>
  abstract canManageCmsAccess(auth: AuthContext): Promise<boolean>
  abstract canAdminReadAudit(auth: AuthContext): Promise<boolean>
  abstract canAdminMintJwt(auth: AuthContext): Promise<boolean>
  abstract canViewDashboard(auth: AuthContext): Promise<boolean>
  abstract canViewDashboardWidget(auth: AuthContext, widgetId: string): Promise<boolean>
  abstract getAdminCapabilities(auth: AuthContext): Promise<AdminCapabilities>
}
