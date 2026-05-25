import type { PoolClient } from 'pg'
import type { UserRole } from '../authz/authz.types'
import type { EntityAuditWriter, LedgerAuditContext } from '../../ledger/ledger-audit'
import type { RequestOrigin } from '../request-context'
import type { AuditContext, AuditRecordInput } from './audit.types'
import { AuditService } from './audit.service'

function toLedgerContext(ctx: AuditContext): LedgerAuditContext {
  return {
    traceId: ctx.traceId,
    origin: ctx.origin,
    auth: ctx.auth ? { userId: ctx.auth.userId, role: ctx.auth.role } : null,
    caller: ctx.caller ? { callerId: ctx.caller.callerId } : null,
  }
}

function toAuditContext(ctx: LedgerAuditContext): AuditContext {
  return {
    traceId: ctx.traceId,
    origin: ctx.origin as RequestOrigin,
    auth: ctx.auth
      ? { userId: ctx.auth.userId, role: ctx.auth.role as UserRole, dataScope: 'real' }
      : null,
    caller: ctx.caller ? { callerId: ctx.caller.callerId, keyId: '' } : null,
    now: new Date(),
    ip: null,
    userAgent: null,
  }
}

export function createLedgerAuditWriter(audit: AuditService): EntityAuditWriter {
  return {
    resolveContext(explicit?: LedgerAuditContext): LedgerAuditContext {
      if (explicit) return explicit
      return toLedgerContext(audit.resolveContext())
    },
    async record(client: PoolClient, ctx: LedgerAuditContext, input: AuditRecordInput) {
      const row = await audit.record(client, toAuditContext(ctx), input)
      return { id: row.id }
    },
  }
}
