import type { PoolClient } from 'pg'

export type LedgerAuditContext = Readonly<{
  traceId: string
  origin: string
  auth: Readonly<{ userId: string; role: string }> | null
  caller: Readonly<{ callerId: string }> | null
}>

export type LedgerAuditLink = Readonly<{
  entityType: string
  entityId: string
  linkRole: string
}>

export type EntityAuditWriter = Readonly<{
  record(
    client: PoolClient,
    ctx: LedgerAuditContext,
    input: Readonly<{
      action: string
      links: LedgerAuditLink[]
      payload?: Record<string, unknown>
      summary?: string
      before?: Record<string, unknown> | null
      after?: Record<string, unknown> | null
    }>,
  ): Promise<{ id: string }>
  resolveContext(explicit?: LedgerAuditContext): LedgerAuditContext
}>
