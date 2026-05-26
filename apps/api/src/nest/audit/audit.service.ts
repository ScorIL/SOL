import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import type { Pool, PoolClient } from 'pg'
import { PG_POOL } from '../tokens'
import { solLog } from '../sol-logger'
import { getRequestContext } from '../request-context.store'
import type {
  AuditContext,
  AuditRecordInput,
  EntityAuditEventRow,
  EntityAuditLinkRow,
} from './audit.types'
import { resolveAuditActor, systemContext } from './audit.types'
import {
  buildDataDelta,
  extractAuditMeta,
  parseAuditChanges,
  parseAuditDataDelta,
  type AuditChange,
} from './audit-diff'

export type AuditEventDto = Readonly<{
  id: string
  occurredAt: string
  traceId: string
  action: string
  summary: string | null
  /** Meta only (ledgerId, …) — delta lives in oldData/newData. */
  payload: Record<string, unknown>
  oldData: Record<string, unknown>
  newData: Record<string, unknown>
  /** Derived at read time for CMS diff UI. */
  changes: AuditChange[]
  actor: Readonly<{ userId: string; role: string }> | null
  origin: string
  callerId: string | null
  links: ReadonlyArray<Readonly<{ entityType: string; entityId: string; linkRole: string }>>
}>

@Injectable()
export class AuditService {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  resolveContext(explicit?: AuditContext): AuditContext {
    return explicit ?? getRequestContext() ?? systemContext()
  }

  async record(
    client: PoolClient,
    ctx: AuditContext,
    input: AuditRecordInput,
  ): Promise<EntityAuditEventRow> {
    if (!input.action.trim()) throw new BadRequestException('audit action required')
    if (input.links.length === 0) throw new BadRequestException('audit links required')

    const actor = resolveAuditActor(ctx)
    const meta = extractAuditMeta(input.payload ?? {})

    const hasExplicitDelta = input.oldData !== undefined || input.newData !== undefined
    const hasBeforeAfter = input.before !== undefined || input.after !== undefined

    let old_data: Record<string, unknown> = {}
    let new_data: Record<string, unknown> = {}

    if (hasExplicitDelta) {
      old_data = input.oldData ?? {}
      new_data = input.newData ?? {}
    } else if (hasBeforeAfter) {
      ;({ old_data, new_data } = buildDataDelta(input.before ?? null, input.after ?? null))
    }

    const payload =
      Object.keys(old_data).length > 0 || Object.keys(new_data).length > 0
        ? { ...meta, old_data, new_data }
        : meta

    const eventRes = await client.query<EntityAuditEventRow>(
      `
        INSERT INTO entity_audit_event(
          trace_id, action, summary, payload,
          actor_user_id, actor_role, origin, caller_id
        )
        VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8)
        RETURNING *
      `,
      [
        ctx.traceId,
        input.action,
        input.summary ?? null,
        JSON.stringify(payload),
        actor.actorUserId,
        actor.actorRole,
        actor.origin,
        actor.callerId,
      ],
    )

    const event = eventRes.rows[0]
    if (!event) throw new Error('audit insert failed')

    for (const link of input.links) {
      await client.query(
        `
          INSERT INTO entity_audit_link(event_id, entity_type, entity_id, link_role)
          VALUES ($1, $2, $3::uuid, $4)
        `,
        [event.id, link.entityType, link.entityId, link.linkRole],
      )
    }

    solLog.info('audit.recorded', {
      traceId: ctx.traceId,
      action: input.action,
      eventId: event.id,
    })

    return event
  }

  async listByEntity(params: {
    entityType: string
    entityId: string
    limit: number
    offset: number
  }): Promise<AuditEventDto[]> {
    const ordered = await this.pool.query<EntityAuditEventRow>(
      `
        SELECT e.*
        FROM entity_audit_event e
        INNER JOIN entity_audit_link l ON l.event_id = e.id
        WHERE l.entity_type = $1 AND l.entity_id = $2::uuid
        ORDER BY e.occurred_at DESC
        LIMIT $3 OFFSET $4
      `,
      [params.entityType, params.entityId, params.limit, params.offset],
    )

    return this.hydrateEvents(ordered.rows)
  }

  async listByTraceId(params: {
    traceId: string
    limit: number
    offset: number
  }): Promise<AuditEventDto[]> {
    const res = await this.pool.query<EntityAuditEventRow>(
      `
        SELECT *
        FROM entity_audit_event
        WHERE trace_id = $1
        ORDER BY occurred_at DESC
        LIMIT $2 OFFSET $3
      `,
      [params.traceId, params.limit, params.offset],
    )
    return this.hydrateEvents(res.rows)
  }

  private async hydrateEvents(rows: EntityAuditEventRow[]): Promise<AuditEventDto[]> {
    if (rows.length === 0) return []

    const ids = rows.map((r) => r.id)
    const linksRes = await this.pool.query<EntityAuditLinkRow>(
      `
        SELECT event_id, entity_type, entity_id, link_role
        FROM entity_audit_link
        WHERE event_id = ANY($1::uuid[])
      `,
      [ids],
    )

    const linksByEvent = new Map<string, EntityAuditLinkRow[]>()
    for (const link of linksRes.rows) {
      const list = linksByEvent.get(link.event_id) ?? []
      list.push(link)
      linksByEvent.set(link.event_id, list)
    }

    return rows.map((row) => {
      const { old_data, new_data } = parseAuditDataDelta(row.payload)
      return {
        id: row.id,
        occurredAt: row.occurred_at,
        traceId: row.trace_id,
        action: row.action,
        summary: row.summary,
        payload: extractAuditMeta(row.payload),
        oldData: old_data,
        newData: new_data,
        changes: parseAuditChanges(row.payload),
        actor:
          row.actor_user_id && row.actor_role
            ? { userId: row.actor_user_id, role: row.actor_role }
            : row.actor_user_id
              ? { userId: row.actor_user_id, role: row.actor_role ?? 'unknown' }
              : null,
        origin: row.origin,
        callerId: row.caller_id,
        links: (linksByEvent.get(row.id) ?? []).map((l) => ({
          entityType: l.entity_type,
          entityId: l.entity_id,
          linkRole: l.link_role,
        })),
      }
    })
  }
}
