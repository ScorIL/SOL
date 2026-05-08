# Features & deployment scope (`apps/api/src/nest/features`)

## Purpose

- **Feature flags**: merge `FEATURE_FLAGS` env defaults with optional Postgres `feature_flag` rows (DB wins on key collision).
- **Data tier labels** on rows (`deployment_tier` on `venue`, `order_session`, `app_user`): which slice of the shared dataset this row belongs to. **Not** “where the binary is deployed”: the **API instance** selects rows via `SOL_DEPLOYMENT_TIER` using a fixed hierarchy.

## Hierarchy (instance × row label)

| API instance (`SOL_DEPLOYMENT_TIER`) | Row labels visible |
|-------------------------------------|---------------------|
| `production` | `production` |
| `staging` | `production`, `staging` |
| `qa` | `production`, `staging`, `qa` |
| `development` | `production`, `staging`, `qa`, `development` |

**QA builds / QA API** (server env `SOL_DEPLOYMENT_TIER=qa`) therefore load **prod + staging + qa** venues and offers when queries use `deploymentDataTiersVisibleToApi()` / `visibleDeploymentTiers()`. Production clients use an API with `SOL_DEPLOYMENT_TIER=production` and never see `qa` / `staging` / `development` rows.

## Rules

- Default flag key is **off** unless set in env or DB.
- Do not put secrets in `feature_flag.description`.
- Every read path for domain data must filter by `visibleDeploymentTiers(SOL_DEPLOYMENT_TIER)` (from `@sol/shared`) or `deploymentDataTiersVisibleToApi()` in this package.

## SQL pattern

```sql
WHERE deployment_tier = ANY($1::text[])
-- bind: visibleDeploymentTiers(apiDeploymentTier) — same as deploymentDataTiersVisibleToApi(getDeploymentTier())
```

## Out of scope

- UI for flag management
- Percentage rollouts / targeting
