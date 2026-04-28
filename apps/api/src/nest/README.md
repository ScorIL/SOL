# `apps/api/src/nest`

NestJS composition root for the backend.

## What this layer is for

- **Wiring** modules together (imports/exports/providers)
- HTTP controllers and WebSocket gateways
- Application services (use-cases) that coordinate DB + outbox + realtime

## What this layer is NOT for

- Pure domain logic (put it in `apps/api/src/*` or `packages/shared`)
- Sharing code across apps (put it in `packages/shared`)
- Ad-hoc cross-module imports that create cycles

## Rules

- Prefer **one-way dependencies**: controllers/gateways → services → DB/outbox.
- Any money/balance/order state is **server-authoritative**.
- Realtime is **signal→pull** by default; only staff order screens may get snapshots.
