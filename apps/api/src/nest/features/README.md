# Features & deployment scope (`apps/api/src/nest/features`)

## Purpose

- **Feature flags**: merge `FEATURE_FLAGS` env defaults with optional Postgres `feature_flag` rows (DB wins on key collision).
- **Deployment tier**: label rows (`deployment_tier`) so dev/QA fixtures stay out of production reads when queries filter by `SOL_DEPLOYMENT_TIER`.

## Rules

- Default flag key is **off** unless set in env or DB.
- Do not put secrets in `feature_flag.description`.
- Every read path for customer-facing data must filter by `visibleDeploymentTiers(env.SOL_DEPLOYMENT_TIER)` (from `@sol/shared`) until a row is explicitly promoted to `production`.

## SQL pattern

```sql
WHERE deployment_tier = ANY($1::text[])
-- bind: visibleDeploymentTiers(apiDeploymentTier)
```

## Out of scope

- UI for flag management
- Percentage rollouts / targeting
