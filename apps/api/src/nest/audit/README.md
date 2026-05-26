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

## Payload format (pgAdmin / DBeaver friendly)

**Stored in DB** — delta-only, two flat json objects:

```json
{
  "ledgerId": "8e3b1c2a-…",
  "old_data": {},
  "new_data": {
    "amountMinor": 500,
    "currency": "RUB",
    "type": "bonus_credit",
    "userId": "f47ac10b-…"
  }
}
```

Update example:

```json
{
  "old_data": { "status": "draft" },
  "new_data": { "status": "published" }
}
```

Rules:

- **`old_data` / `new_data`** contain **only changed keys** — never full entity snapshots
- **`changes[]` is NOT stored** — computed at API read time for CMS
- Other keys (`ledgerId`, …) are meta

### SQL queries (copy-paste in pgAdmin / DBeaver)

Timeline for an entity:

```sql
SELECT
  e.occurred_at,
  e.action,
  e.trace_id,
  e.actor_role,
  e.origin,
  e.payload->'old_data' AS old_data,
  e.payload->'new_data' AS new_data,
  e.payload - 'old_data' - 'new_data' AS meta
FROM entity_audit_event e
JOIN entity_audit_link l ON l.event_id = e.id
WHERE l.entity_type = 'app_user'
  AND l.entity_id = 'f47ac10b-58cc-4372-a567-0e02b2c3d479'::uuid
ORDER BY e.occurred_at DESC
LIMIT 50;
```

One field diff inline:

```sql
SELECT
  e.occurred_at,
  e.action,
  e.payload->'old_data'->>'status' AS status_before,
  e.payload->'new_data'->>'status' AS status_after
FROM entity_audit_event e
WHERE e.action LIKE 'offer.%'
ORDER BY e.occurred_at DESC;
```

By trace:

```sql
SELECT occurred_at, action, payload->'old_data', payload->'new_data'
FROM entity_audit_event
WHERE trace_id = 'audit-test-trace-001'
ORDER BY occurred_at;
```

Links for an event:

```sql
SELECT entity_type, entity_id, link_role
FROM entity_audit_link
WHERE event_id = 'a1b2c3d4-…'::uuid;
```

## vs outbox / ledger

| | `event_outbox` | `wallet_ledger` | `entity_audit_event` |
|--|----------------|-----------------|----------------------|
| Purpose | Async side effects | Financial journal | Human timeline |
| Initiator | No | `user_id` on row | Full actor + origin |
| traceId | In payload (optional) | No | Required column |

Both audit and outbox inserts happen in the **same DB transaction** as the domain write.

## Writing audit events

Use `AuditService.record(client, ctx, input)` inside an open transaction (prefer `DomainTxService`):

```typescript
await domainTx.run(async (client) => {
  const before = await loadOffer(client, id)
  await updateOffer(client, id, patch)
  const after = await loadOffer(client, id)
  await audit.record(client, ctx, {
    action: AuditAction.OfferPublished,
    links: [{ entityType: 'offer', entityId: id, linkRole: 'subject' }],
    before,
    after,
  })
})
```

**Dry-run / validation without persisting** (audit rolled back with domain writes):

```typescript
await domainTx.runRollback(async (client) => {
  await offerService.publishInTx(client, ctx, id)
})
```

Domain service methods that participate in outer transactions should expose `*InTx(client, …)` variants (see `LedgerService.creditBonusInTx`).

Helpers: [`audit-diff.ts`](audit-diff.ts) — `buildDataDelta`, `diffRecords` (read-time only).

Stable action codes: [`audit.actions.ts`](audit.actions.ts).

### Allowlist (write explicitly, no DB triggers)

- Order: `order_session.created`, `.confirmed`, `.cancelled`
- Offer: `offer.created`, `.published`, `.archived`
- Wallet: `wallet_ledger.posted`
- CMS: `cms_page.updated`, `.published`
- Moderation: `social_submission.approved`
- Promotion (future): `.emitted`, `.viewed`, `.declined`, `.applied`

**Do not audit:** reads, health checks, outbox worker status updates, schema migrations.

## Reading (CMS / admin)

| Method | Path | Auth |
|--------|------|------|
| GET | `/admin/audit?entityType=&entityId=` | JWT `moderator` |
| GET | `/admin/audit/by-trace/:traceId` | JWT `moderator` |

API response:

| Field | Source |
|-------|--------|
| `oldData`, `newData` | from `payload` (same as in DB) |
| `changes[]` | **computed at read** via `diffRecords(oldData, newData)` |
| `payload` | meta only (no old_data/new_data duplicate) |
| `traceId` | copyable |

CMS renders `changes[]` or compares `oldData`/`newData` directly.

## traceId → logs workflow

1. API assigns `traceId` from `x-request-id` / `x-trace-id` / `x-correlation-id` (or generates UUID).
2. `RequestLoggingInterceptor` logs `http.request.start` / `http.request.finish` with `traceId`.
3. `AuditService.record` logs `audit.recorded` with the same `traceId`.
4. Outbox payload carries `traceId`; worker logs `outbox.published` / `outbox.failed` with it.
5. Response header **`x-trace-id`** echoes the id to clients.

Search locally:

```bash
yarn workspace @sol/api dev 2>&1 | grep '550e8400'
```

## Context

- HTTP: `getRequestContext()` via AsyncLocalStorage ([`request-context.store.ts`](../request-context.store.ts))
- Worker / scripts: `systemContext(traceId)` + `requestContextStorage.run`

---

## Future: restoring state as of a date

> Saved design note — not implemented in Phase A.

Current schema is an **activity log**, not full event sourcing. Point-in-time restore is possible but not O(1).

### Single entity (e.g. `offer`)

1. Find last event with `occurred_at <= T` (or replay from create).
2. Start from `{}` or a **snapshot** row.
3. Apply each event’s `new_data` forward — **O(k)** events, **k** = event count before T.

Without periodic snapshots, long histories get slower. **Do not** store full snapshots in every audit row — use separate snapshot table or domain table as baseline.

### Aggregate (Order + promotions + user actions)

Requires merging multiple `entity_audit_link` streams — **O(k₁ + k₂ + …)**. Define which `link_role` values belong to “Order state”.

### If restore-on-date becomes a product requirement

| Approach | Read cost | Write cost |
|----------|-----------|------------|
| Replay `old_data`/`new_data` only | O(k) per query | Low (current) |
| Periodic snapshot + replay Δ | O(Δk) | Medium |
| Materialized `entity_state_as_of` | O(1) | High |

**Recommendation:** keep delta-only audit for UI/history; add **`entity_snapshot`** (optional, later) if true point-in-time restore is needed — not full entity copies on every write.
