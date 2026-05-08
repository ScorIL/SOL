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
```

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

# Deployment & flags (defaults are safe for local)
SOL_DEPLOYMENT_TIER=development
FEATURE_FLAGS=
EOF
```

`SOL_DEPLOYMENT_TIER` is **the API instance profile** (not a column on users): it controls which **row labels** in the DB the instance may return — hierarchy `production` ⊂ `staging` ⊂ `qa` ⊂ `development` (e.g. `qa` API sees rows tagged `production`, `staging`, or `qa`). Local dev defaults to `development` (widest). For a **QA client app**, point it at an API server that runs with `SOL_DEPLOYMENT_TIER=qa` if you need prod+staging+qa data on that instance.

`FEATURE_FLAGS` can be comma flags (`alpha,beta`), pairs (`alpha=1,beta=0`), or JSON `{"alpha":true}`. Rows in Postgres `feature_flag` override env for the same key.

## 4) Run migrations

```bash
yarn workspace @sol/api migrate
```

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

## 7) Start the API

```bash
yarn workspace @sol/api dev
```

Check health:

```bash
curl -sS http://127.0.0.1:3200/health
```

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

```bash
cd apps/client
yarn start
```

In the app:

- open **Account** tab
- paste the minted JWT
- go to **API** tab and press `Load /health`

### Start venue app

```bash
cd apps/venue
yarn start
```

In the app:

- open **Account** tab
- paste a JWT minted for a `venue_owner` or `venue_staff` (depending on what you want to test)
- use the lookup tabs to call protected endpoints

## 9) One-shot realtime demo (optional)

This script validates end-to-end: DB → ledger+outbox → BullMQ worker → socket.io signal.

```bash
DEMO_API_PORT=3201 yarn workspace @sol/api demo:realtime
```

If you already run Postgres/Redis yourself:

```bash
SKIP_DOCKER=1 DEMO_API_PORT=3201 yarn workspace @sol/api demo:realtime
```
