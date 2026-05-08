# Roadmap (living document)

This file is a **living roadmap** for Synergy Of Links (SOL). We’ll keep it up to date as we build.

## Guiding principles

- **Server-authoritative**: money, discounts, balances, and order states are authoritative on backend only.
- **Event-driven**: domain writes create `event_outbox` records; delivery is asynchronous.
- **Realtime**: socket.io is used for **signals** (clients pull fresh state), plus **snapshots** only for staff `OrderSession` screens (hybrid mode).
- **i18n/timezones/currencies from day 1**: RU/EN, UTC in DB, IANA timezone per venue, money in minor units with ISO currency codes.
- **Commit per phase**: after each meaningful phase, we cut a commit.

## Phase 0 — Repo foundation (done)

- Monorepo layout (`apps/*`, `packages/*`)
- Formatting (Prettier: single quotes, no semicolons)
- `@sol/shared` foundations (i18n/timezones/money)

## Phase 1 — Backend baseline (done)

- NestJS + socket.io skeleton (`/health`, `/debug/*`)
- Postgres migrations (MVP tables) + migrator
- Ledger write + outbox record in the same DB transaction
- BullMQ worker processes outbox and emits realtime signals
- One-shot docker demo script that validates end-to-end flow

## Phase 2 — Authorization & ACL (in progress)

Goal: add **one authorization boundary** that supports future OpenFGA migration.

- Add `AuthorizationService` interface (policy checks) used by:
  - HTTP Guards (Nest)
  - WS `join` handler (room ACL)
- Implement **Postgres-backed** authorizer (MVP):
  - `user:<id>` room: only self
  - `venue:<id>` room: owner/staff assignment only
  - `order:<id>` room: order customer OR venue staff/owner
- Add tables needed for this:
  - `venue_staff_assignment` (or `staff_session` with venue binding + shift TTL)
- Add feature flag: `AUTHZ_BACKEND=postgres|openfga` (default postgres)

### Feature toggles & deployment scope (foundations)

- **`SOL_DEPLOYMENT_TIER`**: which environment the API instance runs as (`production|staging|qa|development`).
- **`FEATURE_FLAGS`**: env defaults (comma list, `k=v`, or JSON object).
- Postgres `feature_flag` table: runtime overrides (**DB wins** on key clash); cache ~5s in `FeatureFlagsService`.
- Column `deployment_tier` on rows = **data label** (which slice of the dataset). Which labels an **API instance** returns is `SOL_DEPLOYMENT_TIER` (hierarchy: production-only → +staging → +qa → +development). QA client apps target an API with `SOL_DEPLOYMENT_TIER=qa` to see prod+staging+qa venues/offers; prod traffic uses `production`.

## Phase 3 — Core business flows (MVP)

- **Offers**:
  - Create/edit/publish offers (venue owner)
  - Discovery by region + time window (venue timezone)
- **Order sessions**:
  - Create `order_session` (customer)
  - Staff redeems / confirms via QR
  - Hybrid realtime snapshot for staff order view
- **Wallet**:
  - Balance read model (derive from ledger)
  - Spending rules per tier

## Phase 4 — Auth providers (BetterAuth) (MVP+)

- Integrate BetterAuth (phone/email OTP, Apple, Google)
- Link identities to `app_user`
- Separate staff “shift token” (12h) / device binding (optional)

## Phase 5 — Social submissions & moderation (MVP+)

- `social_submission` table + statuses
- Semi-auto validation of links + manual moderation queue
- Ledger rewards posted via transactional outbox

## Phase 6 — Apps

- **Client (Expo)**: offers list/details, QR, wallet, submit links, history
- **Venue (Expo Web)**: offers CRUD, staff login/shift, scanner + order screen
- **CMS (Next.js + Tailwind)**: static content, policies, FAQ, landing pages

## Phase 7 — Production hardening

- Observability (logs/metrics/traces)
- Rate limiting / anti-fraud rules
- Backups, migrations, rollbacks
- Security review (token handling, WS ACL, input validation)
