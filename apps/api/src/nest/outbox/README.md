# Outbox module (`apps/api/src/nest/outbox`)

## Purpose

Guarantee delivery of domain events produced by DB transactions.

- Domain writes insert records into `event_outbox` **within the same transaction**
- Outbox worker scans pending rows and delivers side effects:
  - realtime signals / snapshots
  - future: notifications, integrations, webhooks

## What this module may do

- Read `event_outbox` rows (`pending`)
- Mark rows as `published` / `failed`
- Dispatch side effects in an **idempotent** manner

## What this module must NOT do

- Mutate domain state outside the originating transaction (no “business writes” here)
- Emit realtime messages without a corresponding outbox record

## Conventions

- `type` values are stable strings like `wallet_ledger_posted`
- `payload` must contain minimal identifiers (e.g. `userId`, `ledgerId`)
- Use `dedupe_key` when a handler might be retried
