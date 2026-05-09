import type { DataScope } from '@sol/shared'

export type UserRole = 'customer' | 'venue_owner' | 'venue_staff' | 'moderator'

export type AuthContext = Readonly<{
  userId: string
  role: UserRole
  /** JWT claim `sol_ds`: how much non-production lab data this principal may see. Default real. */
  dataScope: DataScope
}>

export type RoomKind = 'user' | 'venue' | 'order'

export type ParsedRoom = Readonly<{
  kind: RoomKind
  id: string
  raw: string
}>

export function parseRoom(raw: string): ParsedRoom | null {
  const s = raw.trim()
  const idx = s.indexOf(':')
  if (idx <= 0) return null
  const kind = s.slice(0, idx) as RoomKind
  const id = s.slice(idx + 1)
  if (!id) return null
  if (kind !== 'user' && kind !== 'venue' && kind !== 'order') return null
  return { kind, id, raw: s }
}
