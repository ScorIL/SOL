# CMS (`apps/cms`)

Platform admin backoffice (Next.js + Tailwind). Port **8280**.

**Architecture:** [docs/CMS.md](../../docs/CMS.md)

## Dev

```bash
# API on 3200, Postgres migrated
yarn workspace @sol/cms dev
```

Open http://localhost:8280 — paste a dev JWT for a user with `cms_user_access` enabled.

**One-liner (easiest):**

```bash
yarn workspace @sol/api cms:dev-token
# copy printed JWT → http://localhost:8280/login
```

**Manual:**

```bash
# 1) mint identity JWT for an existing app_user
yarn workspace @sol/api mint:jwt --userId <uuid> --role customer

# 2) grant CMS access (required — domain role ≠ CMS access)
yarn workspace @sol/api cms:grant --userId <uuid> --cmsRole dev_admin
```

## Scope

- Dashboard snapshots (ACL-filtered widgets)
- Admin CRUD: users, venues, offers, locale/currency catalogs
- CMS access editor (`dev_admin`)

Authorization: extended `AuthorizationService` policy methods; RBAC in `cms_*` tables is storage only.

## Not here

- Marketing/legal public site (deferred)
- Venue owner day-to-day → `apps/venue`
