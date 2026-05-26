# CMS — platform admin (`apps/cms`)

Next.js + Tailwind backoffice for operators. **Not** the marketing/legal site (deferred).

## Goals

- **Dashboard:** point-in-time system/business snapshots; layout configurable per user; widgets filtered by ACL
- **CRUD:** `app_user`, `venue`, `offer`, locale/currency catalogs
- **CMS access:** assign roles (`reader`, `support`, `dev_admin`) and per-user allow/deny overrides

## Authorization (option A — locked)

| Layer | Owner |
| ----- | ----- |
| **Storage** | Postgres `cms_*` tables |
| **Enforcement** | `AuthorizationService.canAdmin*` / `canViewDashboardWidget` |
| **CMS UI nav** | `GET /admin/me/capabilities` (UX only; API re-checks) |

Domain `app_user.role` (customer, venue_owner, …) is **separate** from CMS roles. JWT identity + `cms_user_access` row required.

### CMS roles (seed)

| Role | Typical grants |
| ---- | -------------- |
| `reader` | dashboard + read lists |
| `support` | reader + write users/venues/offers |
| `dev_admin` | full incl. publish, catalogs, system widgets, `cms:access:manage` |

Effective grants: role permissions ∪ allow overrides \ deny overrides.

## API (`/admin/*`)

All routes: `JwtAuthGuard` + `AdminPolicyGuard` → `AuthorizationService` policy.

See [apps/api/src/nest/authz/README.md](../apps/api/src/nest/authz/README.md) for policy method list.

## Dev

Port **8280**. See [apps/cms/README.md](../apps/cms/README.md) and [DEV_ONBOARDING.md](../DEV_ONBOARDING.md).

## Boundaries

| Concern | Owner |
| ------- | ----- |
| Platform admin CRUD | **CMS** + `/admin/*` API |
| Venue owner offer CRUD | **Venue app** (Phase 6) |
| Wallet / orders / ledger | **API** only |
| Marketing pages | deferred |

## Related

- [ROADMAP.md](../ROADMAP.md)
- Migration `007_admin_reference_and_cms_access.sql`
