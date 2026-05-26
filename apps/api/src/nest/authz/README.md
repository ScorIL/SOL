# AuthZ (`apps/api/src/nest/authz`)

## Purpose

Single authorization boundary for the backend.

All permission checks must go through `AuthorizationService` so we can:

- start with Postgres-backed ACL for MVP
- migrate to OpenFGA later without rewriting controllers/gateways

## What belongs here

- Policy checks like `canJoinRoom`, `canAccessVenue`, `canAccessOrderSession`
- **Platform admin (CMS):** `canAccessCms`, `canAdminListUsers`, `canAdminWriteUsers`, …, `canViewDashboardWidget`, `getAdminCapabilities`
- CMS RBAC storage: `cms_role`, `cms_user_role`, `cms_user_permission` — resolved inside `PostgresAuthorizationService` (`cms-grants.ts`), not a separate permission service
- Implementations:
  - `PostgresAuthorizationService` (MVP)
  - future: `OpenFgaAuthorizationService`

## What does NOT belong here

- Authentication (BetterAuth / JWT verification)
- Business logic for ledger/offers/orders

## Rules

- Prefer checks based on **stable identifiers** (`userId`, `venueId`, `orderSessionId`)
- Do not leak data via WS: keep WS mostly **signal→pull** and enforce ACL on HTTP reads.

## Debug auth (temporary)

Until BetterAuth is integrated, HTTP + WS can use **debug-only auth** gated by `ALLOW_INSECURE_DEBUG_AUTH`.

- HTTP (when wired on an endpoint): `x-debug-user-id`, `x-debug-role`, optional `x-debug-data-scope`
- WS: connection still requires JWT; when debug is enabled, optional `x-debug-*` headers may override the auth context after JWT succeeds
