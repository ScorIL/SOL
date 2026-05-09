# Features & data scope (`apps/api/src/nest/features`)

## Purpose

- **Feature flags**: merge `FEATURE_FLAGS` env defaults with optional Postgres `feature_flag` rows (DB wins on key collision).
- **`data_scope` on rows** (`venue`, `order_session`, `app_user`): **`real` | `qa` | `dev`** — which *slice of the dataset* the row belongs to (e.g. public catalog vs QA-only venue in the same DB).

## Who sees what (visibility)

Visibility is **`visibleDataScopesForViewer(JWT.sol_ds)` ∩ optional `DATA_SCOPE_CAP`**, not «which server you called».

| JWT claim `sol_ds` | Row labels readable |
|-------------------|---------------------|
| `real` (default if omitted) | `real` only |
| `qa` | `real`, `qa` |
| `dev` | `real`, `qa`, `dev` |

Examples:

- Retail customer token (default `sol_ds=real`) — only **real** venues/offers in discovery.
- QA engineer token (`sol_ds=qa`) — **real** + **qa** rows (QA-owned venues stay `data_scope=qa`).

Optional **`DATA_SCOPE_CAP`** on the server: hard ceiling (e.g. cap `qa` in prod cluster → never return `dev` rows even if JWT says `dev`).

## SQL pattern

```sql
WHERE data_scope = ANY($1::text[])
-- bind: DataScopePolicyService.visibleRowScopes(auth) from the JWT context
```

## Discovery list endpoints (`VenueController`)

- `GET /venues?limit&offset` — venues visible under the JWT + cap.
- `GET /venues/:venueId/offers?limit&offset&status` — joins `offer` × `venue`; both sides must satisfy `visibleRowScopes(auth)`. **`customer` always lists `published` only**. `draft` / `archived` require **`canAccessVenue`** (owner/staff assignment).

## Rules

- Default `sol_ds` when claim absent: **`real`**.
- Default flag key is **off** unless set in env or DB.
- Do not put secrets in `feature_flag.description`.

## Out of scope

- CMS UI for flags
- Percentage rollouts
