# Dev onboarding

This guide describes how to run SOL locally and test the Expo apps against the API.

## Prerequisites

- Node.js (same major as the repo uses)
- Yarn (Corepack enabled)
- Docker Desktop (recommended for local Postgres/Redis)
- Xcode / Android Studio (optional for native simulators)

## 1) Install dependencies

From repo root:

```bash
yarn install
yarn setup:hooks
```

`setup:hooks` enables the git pre-commit check for domain writes + audit (see `.cursor/rules/domain-audit.mdc`).

## 2) Start Postgres + Redis

We reuse the test compose file (good enough for dev):

```bash
docker compose -f apps/api/docker-compose.test.yml up -d
```

Defaults:

- Postgres: `localhost:5332`, db `sol_test`, user/pass `postgres/postgres`
- Redis: `localhost:6379`

## 3) Configure API env

Create `apps/api/.env` (this file is gitignored):

```bash
cat > apps/api/.env <<'EOF'
POSTGRES_HOST=127.0.0.1
POSTGRES_PORT=5332
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=sol_test

REDIS_HOST=127.0.0.1
REDIS_PORT=6379

API_SERVICE_PORT=3200

# Auth (HS256)
JWT_SECRET=dev_secret_change_me_please_32_chars
JWT_ISSUER=sol
JWT_AUDIENCE=sol

# Data scope ceiling (optional) & flags
# DATA_SCOPE_CAP=qa
FEATURE_FLAGS=
EOF
```

**Visibility of venues/orders** is driven by **JWT claim `sol_ds`**: `real` (default), `qa`, or `dev` — mint with `yarn workspace @sol/api mint:jwt --dataScope qa ...`. Row columns: `**data_scope**` on `venue` / `order_session` / `app_user` with values `real` | `qa` | `dev`. Optional `**DATA_SCOPE_CAP**` caps what the server may return regardless of JWT (e.g. never `dev` on prod).

`FEATURE_FLAGS` can be comma flags (`alpha,beta`), pairs (`alpha=1,beta=0`), or JSON `{"alpha":true}`. Rows in Postgres `feature_flag` override env for the same key.

## 4) Run migrations

```bash
yarn workspace @sol/api migrate
```

## 4b) Seed demo venue (client Offers tab)

Creates **SOL Demo Cafe**, customer + staff users, staff assignment, published tier offer, and prints JWTs (idempotent):

```bash
yarn seed:dev
```

Paste `tokens.customer` into **client** Account, `tokens.staff` into **venue** Account, then client → **Offers** → load venues → claim → activate.

## 5) Create a user in DB

Create a user and copy the returned UUID:

```bash
docker exec -i api-postgres-1 psql -U postgres -d sol_test <<'SQL'
INSERT INTO app_user(role, locale, currency)
VALUES ('customer', 'ru', 'RUB')
RETURNING id;
SQL
```

You can also create a venue owner/staff user by changing `role`.

## 6) Mint a JWT for that user

Use the UUID from the previous step:

```bash
yarn workspace @sol/api mint:jwt --userId <UUID_FROM_DB> --role customer
```

Copy the printed token.

JWT storage is **per app**: `sol.jwt.client` vs `sol.jwt.venue` (client and venue do not share the same saved token). Mint separate tokens for `customer` vs `venue_owner` / `venue_staff` when testing both apps.

If Postgres was reset or migrated on a fresh DB, old saved JWTs still verify cryptographically but their `sub` user id may no longer exist — API returns **401** with a hint to re-run `yarn seed:dev` and paste a new token.

### Offers → order session (client + venue apps)

Run `yarn seed:dev` — creates **SOL Demo Cafe**, published **Tier slots promo** (5×T5 @$50, 5×T4 @$60, 3×T1 @$100, **$300** total budget in minor units), dev customer at **tier 1**, and JWTs.

1. **Venue** (tab **Offers**): **Create draft (tier template)** → publish. Limits are optional at each level (omit or `null` = ∞):
   - **Offer:** `maxTotalClaims`, `budgetTotalMinor`
   - **Per tier:** `compensationMinor` (required), `maxClaims`, `maxBudgetMinor`
   Only set caps you need; e.g. tier with payout only + offer-wide `$300` budget.
2. **Client** (`apps/client`, tab **Offers**): load venues → pick venue → **claim** offer → **Activate order session** → `/order/:id`.
3. **Venue** (tab **Sessions**): paste order id or scan QR → **Confirm** / **Cancel**.

API: `GET /offers?timezone=Europe/Moscow&openNow=true`, `POST /offer-claims/:id/cancel` (releases offer budget), `GET /me/wallet`. Staff **confirm** posts compensation to `wallet_ledger`.

Order detail screens subscribe to socket.io `/realtime`, join `order:<id>`, and apply `order_session_snapshot` / refresh on `order_session_updated` (JWT required on connect).

**Investor demo:** see [`DEMO.md`](../DEMO.md) for the full walkthrough script.

**QR redeem (MVP):** while status is `created`, the client shows a QR encoding `venue://order/<uuid>`. Venue app **Sessions → Scan QR** (or paste id). Signed payloads are a later phase (`@sol/shared` `buildOrderSessionDeeplink` / `parseOrderSessionDeeplink`).

## Debug auth headers (dev-only)

We have debug auth implemented as guards/middleware, but **HTTP endpoints in this repo are currently JWT-only** (e.g. `/me` requires `Authorization: Bearer ...`).

Still, for local development and future wiring:

- **Enable flag**: debug auth is disabled by default and only works when `ALLOW_INSECURE_DEBUG_AUTH=1` (disable via unset or `0`).
- **Never enable it in production.**

### HTTP debug headers (guard exists, not wired to controllers yet)

Supported headers (when `DebugAuthGuard` is applied on an endpoint):

- `x-debug-user-id`: user UUID
- `x-debug-role`: `customer` | `venue_owner` | `venue_staff` | `moderator`
- `x-debug-data-scope`: `real` | `qa` | `dev` (maps to JWT claim `sol_ds`)

### WS debug headers (used by socket middleware)

WS currently **always requires JWT** during the connection handshake. When debug WS auth is enabled, `x-debug-`* headers can be used to **override** the authenticated context after JWT succeeds:

- `x-debug-user-id`
- `x-debug-role`
- `x-debug-data-scope` (optional)

If `x-debug-data-scope` is omitted, it defaults to `real`.

## 7) Start the API

From repo root (or per app):

```bash
yarn dev:api          # :3200
yarn dev:cms          # :8280
yarn dev:client       # Expo dev client :8282
yarn dev:venue        # Expo dev client :8281
yarn dev              # all four in parallel
```

Equivalent:

```bash
yarn workspace @sol/api dev
```

Check health:

```bash
curl -sS http://127.0.0.1:3200/health
```

**Expo web:** the API enables CORS for Metro origins. Restart the API after pulling if `/health` works in `curl` but fails in the browser app.

**Physical device:** `127.0.0.1` in `EXPO_PUBLIC_API_BASE_URL` points at the phone, not your Mac — use your machine’s LAN IP (e.g. `http://192.168.1.80:3200`).

**Android emulator:** use `http://10.0.2.2:3200` instead of `127.0.0.1`.

## 8) Run Expo apps

### Configure API base URL for Expo

Expo apps read:

- `EXPO_PUBLIC_API_BASE_URL`

For **iOS simulator / Android emulator**, this usually works:

- `http://127.0.0.1:3200`

For a **physical device**, use your machine LAN IP, e.g.:

- `http://192.168.1.80:3200`

Create `apps/client/.env` and `apps/venue/.env` (gitignored by app-level `.gitignore`):

```bash
cat > apps/client/.env <<'EOF'
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:3200
EOF

cat > apps/venue/.env <<'EOF'
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:3200
EOF
```

### Start client app

Metro default port: **8282**.

**iOS simulator (dev build, not Expo Go):**

```bash
cd apps/client
# first time or after native dep changes — pick your simulator name from:
# xcrun simctl list devices available | grep iPhone
yarn ios -- --device "iPhone 17"

# daily dev — Metro for the installed dev client (NOT Expo Go):
yarn start
```

`yarn start` uses `--dev-client`. For Expo Go only: `yarn start:go`.

Open web preview: [http://127.0.0.1:8282](http://127.0.0.1:8282)

In the app:

- open **Account** tab
- paste the minted JWT
- go to **API** tab and press `Load /health`

### Start venue app

Metro default port: **8281** (parallel with client).

```bash
cd apps/venue
yarn ios -- --device "iPhone 17"   # first time / native changes
yarn start                        # dev client on 8281
```

Open web preview: [http://127.0.0.1:8281](http://127.0.0.1:8281)

In the app:

- open **Account** tab
- paste a JWT minted for a `venue_owner` or `venue_staff` (depending on what you want to test)
- use the lookup tabs to call protected endpoints

## 9) Request tracing & audit logs

Every API request gets a `**traceId`** (from client header or server-generated UUID).

**Client headers** (Expo apps send automatically):

- `x-request-id` — preferred
- Also accepted: `x-trace-id`, `x-correlation-id`

**Response:** `x-trace-id` echo header.

**Structured logs** (stdout JSON) include `traceId` on HTTP, audit, and outbox lines:

```json
{"level":"info","traceId":"abc-123","msg":"audit.recorded","action":"wallet_ledger.posted"}
```

**Find logs from an audit event** (CMS shows `traceId` on each row):

```bash
yarn workspace @sol/api dev 2>&1 | grep 'abc-123'
```

Admin read API (moderator JWT):

- `GET /admin/audit?entityType=app_user&entityId=<uuid>`
- `GET /admin/audit/by-trace/<traceId>`

See `[apps/api/src/nest/audit/README.md](apps/api/src/nest/audit/README.md)`.

## 10) CMS platform admin (port 8280)

```bash
yarn dev:cms
```

Open [http://localhost:8280](http://localhost:8280) — login with a dev JWT for a user that has CMS access.

**Easiest:**

```bash
yarn workspace @sol/api cms:dev-token

**CMS venue card:** `/admin/venues/<id>` — owner, `venue_staff_assignment` list, and **Mint JWT** (support/dev_admin; grant `jwt:mint`, migration `009`). API: `POST /admin/users/:id/mint-jwt` with optional `{ role, dataScope }`.
# copy JWT → http://localhost:8280/login
```

**Manual:** CMS access is separate from domain `app_user.role`:

```bash
yarn workspace @sol/api mint:jwt --userId <uuid> --role moderator
yarn workspace @sol/api cms:grant --userId <uuid> --cmsRole dev_admin
```

Roles: `reader` (read-only + audit), `support` (+ writes), `dev_admin` (full + CMS access editor).

User **audit timeline** in CMS: Users → **timeline** → `GET /admin/audit` (grant `audit:read`; migration `008_cms_audit_read_grant.sql`).

Authorization: `AuthorizationService` policy methods — see [docs/CMS.md](docs/CMS.md).

## 11) One-shot realtime demo (optional)

This script validates end-to-end: DB → ledger+outbox → BullMQ worker → socket.io signal.

```bash
DEMO_API_PORT=3201 yarn workspace @sol/api demo:realtime
```

If you already run Postgres/Redis yourself:

```bash
SKIP_DOCKER=1 DEMO_API_PORT=3201 yarn workspace @sol/api demo:realtime
```

