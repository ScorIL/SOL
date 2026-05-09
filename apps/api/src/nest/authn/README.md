# AuthN (`apps/api/src/nest/authn`)

## Purpose

Authentication context extraction for HTTP/WS entrypoints.

## Current scope (MVP debug mode)

- `DebugAuthGuard` reads debug headers and sets `req.auth`
- Enabled only when `ALLOW_INSECURE_DEBUG_AUTH=true`

## Current scope (JWT)

- `JwtAuthGuard` for HTTP reads `Authorization: Bearer <token>` and sets `req.auth`
- Websocket middleware reads bearer token (header) or `handshake.auth.token` and sets `socket.data.auth`
- Optional claim **`sol_ds`**: `real` | `qa` | `dev` — how much non‑`real` data the principal may read (defaults to **`real`** if omitted). Drives `AuthContext.dataScope` and row visibility with `data_scope` columns.

## Current scope (Request Signature / Caller ID)

Used for server-to-server requests (CMS → API) to identify the **caller** separately from the end-user (JWT).

- `SignatureAuthGuard` validates:
  - `x-sol-caller-id`, `x-sol-key-id`, `x-sol-ts`, `x-sol-nonce`, `x-sol-body-sha256`, `x-sol-sig`
  - canonical string HMAC-SHA256 (base64url)
  - anti-replay nonce via Redis
- On success sets `req.caller`

## Out of scope

- Real user authentication providers (BetterAuth/JWT issuance/refresh)
- Session lifecycle and token revocation

## Rules

- Never enable debug auth in production.
- AuthN only identifies user context; authorization decisions are done by `AuthorizationService`.
