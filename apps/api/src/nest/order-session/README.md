# Order session module (`apps/api/src/nest/order-session`)

## Purpose

HTTP handlers for order-session resources.

## Current scope

- Read order session by id (`GET /order-sessions/:orderSessionId`)
- Guarded by:
  - `DebugAuthGuard`
  - `OrderSessionAccessGuard` (customer self or venue owner/staff)

## Out of scope

- Create/update order-session lifecycle transitions
- Staff confirmation/redeem actions
- Snapshot projection logic (realtime handles delivery only)

## Rules

- Controller stays thin: query/read only.
- Authorization is centralized in `AuthorizationService`.
