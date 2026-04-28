import type { AuthContext, ParsedRoom } from './authz.types'

export abstract class AuthorizationService {
  abstract canJoinRoom(auth: AuthContext, room: ParsedRoom): Promise<boolean>
}
