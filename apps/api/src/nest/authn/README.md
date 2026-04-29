# AuthN (`apps/api/src/nest/authn`)

## Purpose

Authentication context extraction for HTTP/WS entrypoints.

## Current scope (MVP debug mode)

- `DebugAuthGuard` reads debug headers and sets `req.auth`
- Enabled only when `ALLOW_INSECURE_DEBUG_AUTH=true`

## Out of scope

- Real user authentication providers (BetterAuth/JWT issuance/refresh)
- Session lifecycle and token revocation

## Rules

- Never enable debug auth in production.
- AuthN only identifies user context; authorization decisions are done by `AuthorizationService`.
