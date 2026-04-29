import type { AuthContext, ParsedRoom } from './authz.types'

export abstract class AuthorizationService {
  abstract canJoinRoom(auth: AuthContext, room: ParsedRoom): Promise<boolean>
  abstract canAccessVenue(auth: AuthContext, venueId: string): Promise<boolean>
  abstract canAccessOrderSession(auth: AuthContext, orderSessionId: string): Promise<boolean>
}
