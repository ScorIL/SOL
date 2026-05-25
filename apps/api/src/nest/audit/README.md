# Entity audit (`apps/api/src/nest/audit`)

Append-only **domain activity log** for entity-centric timelines in CMS and support tools.

## Purpose

- One row per **meaningful business action** (not every SQL `UPDATE`)
- **Initiator** on every event: `actor_user_id`, `actor_role`, `origin`, optional `caller_id`
- **`trace_id`** correlates with API logs — observer copies `traceId` from audit and greps stdout

## Tables

| Table | Role |
|-------|------|
| `entity_audit_event` | Event: `action`, `payload`, initiator, `trace_id` |
| `entity_audit_link` | Graph edges: `(entity_type, entity_id, link_role)` → build timelines |

Migration: [`migrations/007_entity_audit.sql`](../../migrations/007_entity_audit.sql)

## vs outbox / ledger

| | `event_outbox` | `wallet_ledger` | `entity_audit_event` |
|--|----------------|-----------------|----------------------|
| Purpose | Async side effects | Financial journal | Human timeline |
| Initiator | No | `user_id` on row | Full actor + origin |
| traceId | In payload (optional) | No | Required column |

Both audit and outbox inserts happen in the **same DB transaction** as the domain write.

## Writing audit events

Use `AuditService.record(client, ctx, input)` inside an open transaction:

```typescript
await audit.record(client, ctx, {
  action: AuditAction.OrderSessionCreated,
  links: [
    { entityType: 'order_session', entityId: orderId, linkRole: 'subject' },
    { entityType: 'app_user', entityId: customerId, linkRole: 'actor' },
  ],
  payload: { status: 'created' },
})
```

Stable action codes live in [`audit.actions.ts`](audit.actions.ts).

### Allowlist (write explicitly, no DB triggers)

- Order: `order_session.created`, `.confirmed`, `.cancelled`
- Offer: `offer.created`, `.published`, `.archived`
- Wallet: `wallet_ledger.posted` (reference ledger id in payload)
- CMS: `cms_page.updated`, `.published`
- Moderation: `social_submission.approved`
- Promotion (future): `.emitted`, `.viewed`, `.declined`, `.applied`

**Do not audit:** reads, health checks, outbox worker status updates, schema migrations.

## Reading (CMS / admin)

| Method | Path | Auth |
|--------|------|------|
| GET | `/admin/audit?entityType=&entityId=` | JWT `moderator` |
| GET | `/admin/audit/by-trace/:traceId` | JWT `moderator` |

Response includes `traceId` (copyable) and `links[]` for related entities.

## traceId → logs workflow

1. API assigns `traceId` from `x-request-id` / `x-trace-id` / `x-correlation-id` (or generates UUID).
2. `RequestLoggingInterceptor` logs `http.request.start` / `http.request.finish` with `traceId`.
3. `AuditService.record` logs `audit.recorded` with the same `traceId`.
4. Outbox payload carries `traceId`; worker logs `outbox.published` / `outbox.failed` with it.
5. Response header **`x-trace-id`** echoes the id to clients.

Log format (stdout JSON):

```json
{"level":"info","traceId":"550e8400-...","msg":"audit.recorded","action":"wallet_ledger.posted","eventId":"..."}
```

Search locally:

```bash
yarn workspace @sol/api dev 2>&1 | grep '550e8400'
```

## Context

- HTTP: `getRequestContext()` via AsyncLocalStorage ([`request-context.store.ts`](../request-context.store.ts))
- Worker / scripts: `systemContext(traceId)` + `requestContextStorage.run`
