# Ledger (`apps/api/src/ledger`)

## Purpose

Implement **server-authoritative** wallet operations using an append-only `wallet_ledger`.

## Rules

- Money is stored in **minor units** (integer) + ISO currency code.
- Ledger operations must be **transactional** and must create outbox events (`event_outbox`) in the same transaction.
- Support **idempotency** using `idempotency_key`.

## What belongs here

- Ledger write operations (credit/debit)
- Balance calculation (read model) if derived from ledger

## What does NOT belong here

- Offer/order flow logic (put it in their own modules)
- Realtime delivery (outbox worker handles side effects)
