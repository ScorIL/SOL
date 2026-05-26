import type { RequestContext } from '../request-context'
import type { UserRole } from '../authz/authz.types'

export type AuditLinkInput = Readonly<{
  entityType: string
  entityId: string
  linkRole: string
}>

export type AuditRecordInput = Readonly<{
  action: string
  links: AuditLinkInput[]
  payload?: Record<string, unknown>
  summary?: string
  /**
   * Delta-only field snapshots (stored as payload.old_data / payload.new_data).
   * Pass `before`/`after` full records — only changed keys are persisted.
   */
  oldData?: Record<string, unknown> | null
  newData?: Record<string, unknown> | null
  before?: Record<string, unknown> | null
  after?: Record<string, unknown> | null
}>

export type SystemContext = Readonly<{
  traceId: string
  origin: 'system'
  auth: null
  caller: null
  now: Date
  ip: null
  userAgent: null
}>

export type AuditContext = RequestContext | SystemContext

export type EntityAuditEventRow = Readonly<{
  id: string
  occurred_at: string
  trace_id: string
  action: string
  summary: string | null
  payload: Record<string, unknown>
  actor_user_id: string | null
  actor_role: string | null
  origin: string
  caller_id: string | null
}>

export type EntityAuditLinkRow = Readonly<{
  event_id: string
  entity_type: string
  entity_id: string
  link_role: string
}>

export function systemContext(traceId?: string): SystemContext {
  return {
    traceId: traceId ?? crypto.randomUUID(),
    origin: 'system',
    auth: null,
    caller: null,
    now: new Date(),
    ip: null,
    userAgent: null,
  }
}

export function resolveAuditActor(ctx: AuditContext): Readonly<{
  actorUserId: string | null
  actorRole: UserRole | null
  origin: string
  callerId: string | null
}> {
  return {
    actorUserId: ctx.auth?.userId ?? null,
    actorRole: ctx.auth?.role ?? null,
    origin: ctx.origin,
    callerId: ctx.caller?.callerId ?? null,
  }
}
