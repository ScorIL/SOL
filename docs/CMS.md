# CMS design (Synergy Of Links)

Living architecture for `apps/cms` — **Next.js App Router + Tailwind**. Aligns with [ROADMAP.md](../ROADMAP.md) Phase 6 (static content) and Phase 5 (moderation queue UI).

## Goals

- Ship **marketing, legal, and help content** without app store releases.
- Give **moderators** a desktop-friendly admin UI (better than Expo for long forms and queues).
- Keep **business domain** (offers, orders, wallet, ledger) in the API and mobile apps — CMS is not a second backend.

## Boundaries: who owns what

| Concern | Owner | Notes |
|--------|--------|--------|
| Landing pages, FAQ, policies, blog-style pages | **CMS** | Public read; draft/publish workflow |
| Offer CRUD, venue settings, staff shift, QR scan | **Venue app** (Expo) | Uses Nest + `AuthorizationService` / venue ACL |
| Customer discovery, wallet, social link submit | **Client app** (Expo) | Reads published offers via API |
| Money, order state, ledger, outbox | **API only** | Server-authoritative |
| Social submission **validation + rewards** | **API** | Ledger + outbox |
| Social submission **moderation queue UI** | **CMS (Phase 5+)** | Moderator role; actions call API |
| Feature flag **runtime** | **API** (`feature_flag` + env) | CMS may add **admin UI** later (optional) |
| `data_scope` / JWT `sol_ds` visibility | **API** | CMS content rows follow same model |

**Rule:** CMS never writes to `wallet_ledger`, `order_session`, or `offer` directly. Venue owners never use CMS for offer publishing (venue app). Moderators never edit venue offers in CMS unless we explicitly add a cross-tool “support override” later (out of MVP).

---

## Content types

### MVP (Phase 6 slice)

| Type | Purpose | Public API | Editor |
|------|---------|------------|--------|
| **`content_page`** | Landing, about, generic marketing | `GET /content/pages/:slug` | Moderator |
| **`legal_document`** | Privacy, terms, cookies | `GET /content/legal/:kind` | Moderator |
| **`faq_entry`** | Help / FAQ | `GET /content/faq` | Moderator |

Shared fields (all types):

- `id` (uuid)
- `status`: `draft` | `published` | `archived`
- `data_scope`: `real` | `qa` | `dev` (same semantics as `venue` / `offer`)
- `created_at`, `updated_at`, `published_at`
- `updated_by_user_id` → `app_user` (audit)

Localized payload (see i18n below):

- `slug` per locale (or global slug + locale suffix in URL)
- `title`, `body` (Markdown or portable JSON blocks — **Markdown for MVP**)
- `locale`: `ru` | `en`

### Later

| Type | Phase | Notes |
|------|-------|--------|
| **`navigation_menu`** | 6+ | Header/footer links; still API-served |
| **`site_banner`** | 6+ | App-wide promo strip; optional feature-flag link |
| **`social_submission` queue views** | 5 | List/filter/approve/reject; no duplicate table in CMS |
| **Feature flag admin** | 2+ UI | Thin CRUD over existing `feature_flag` table |
| **Rich blocks / page builder** | 7+ | JSON schema (hero, CTA, columns); not MVP |

---

## API contract: headless content in Postgres

**Recommendation:** add **`cms_*` tables in the same Postgres** as the API. All writes go through **Nest HTTP** (new `ContentModule`), not from Next.js with a DB connection.

```
┌─────────────┐     JWT (moderator)      ┌─────────────┐
│  apps/cms   │ ───────────────────────► │  apps/api   │
│  (Next.js)  │     public GET (CDN)     │  (NestJS)   │
└─────────────┘ ◄─────────────────────── └──────┬──────┘
       │                                         │
       │  SSR/ISR fetch published pages          │ migrations
       └────────────────────────────────────────►│ Postgres
                                                 │ cms_content_*
```

### Why not CMS → Postgres direct?

- Single authorization boundary (`AuthorizationService` / future OpenFGA).
- One migration story (`apps/api/migrations`).
- Audit and validation live in one place.
- Matches “server-authoritative” principle.

### Why not a separate CMS database?

- Extra sync, duplicate i18n/locale tooling, harder preview with `data_scope`.
- Only consider if marketing team needs isolated blast radius — not MVP.

### Public read endpoints (no auth)

All return **only** rows where:

- `status = 'published'`
- `data_scope` ∈ `visibleRowScopes(auth)` — for anonymous reads, treat viewer as **`real`** (same as customer JWT default).

| Method | Path | Description |
|--------|------|-------------|
| GET | `/content/pages/:slug?locale=ru` | Single page |
| GET | `/content/legal/:kind?locale=ru` | `kind` ∈ `privacy`, `terms`, … |
| GET | `/content/faq?locale=ru` | Ordered list |

Optional: `GET /content/pages` for sitemap generation (CMS or Next builds sitemap at build time).

### Moderator write endpoints (JWT + role)

Guard: `JwtAuthGuard` + role `moderator` (extend with `cms:write` permission later if roles split).

| Method | Path | Description |
|--------|------|-------------|
| GET | `/admin/content/pages` | List with filters (`status`, `data_scope`, `locale`) |
| POST | `/admin/content/pages` | Create draft |
| PATCH | `/admin/content/pages/:id` | Update |
| POST | `/admin/content/pages/:id/publish` | `draft → published`, set `published_at` |
| POST | `/admin/content/pages/:id/archive` | |

Mirror for `legal`, `faq`. **No DELETE** in MVP — use `archived`.

Internal/service routes (`SignatureAuthGuard`, kid `cms` or `internal`) only if we add server-side revalidation webhooks — optional Phase 6+.

---

## Auth model for CMS editors

### MVP

- Reuse **`app_user.role = 'moderator'`** (already in schema).
- CMS login: email OTP or shared dev JWT mint (`mint:jwt --role moderator`) until **BetterAuth** (Phase 4).
- Next.js stores session (httpOnly cookie) wrapping **API JWT**; browser calls API with `Authorization: Bearer`.
- **Do not** introduce `cms_user` table until we need editors who are not moderators (e.g. marketing-only, no submission queue access).

### Phase 4+ (BetterAuth)

- BetterAuth session on CMS origin; exchange for API JWT with `role` + optional `permissions[]`.
- Staff/venue roles **must not** access `/admin/content/*` unless explicitly granted.

### Roles matrix (target)

| Role | CMS pages | Moderation queue | Feature flags UI | Venue offers |
|------|-----------|------------------|------------------|--------------|
| `moderator` | read/write/publish | read/write | read/write (later) | — |
| `venue_owner` | — | — | — | via venue app |
| `venue_staff` | — | — | — | via venue app |
| `customer` | — | — | — | — |

---

## i18n strategy

- Locales: **`ru`**, **`en`** (`@sol/shared` `SupportedLocales`).
- **One row per (entity, locale)** — e.g. `(page_id, locale)` or separate rows with `slug` unique per `(slug, locale)`.

Recommended schema sketch:

```sql
-- cms_page: identity + workflow (locale-agnostic)
-- cms_page_locale: slug, title, body_md, locale

CREATE TABLE cms_page (
  id uuid PRIMARY KEY,
  status text NOT NULL CHECK (status IN ('draft','published','archived')),
  data_scope text NOT NULL DEFAULT 'real' CHECK (data_scope IN ('real','qa','dev')),
  published_at timestamptz,
  updated_by_user_id uuid REFERENCES app_user(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE cms_page_locale (
  page_id uuid REFERENCES cms_page(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale IN ('ru','en')),
  slug text NOT NULL,
  title text NOT NULL,
  body_md text NOT NULL DEFAULT '',
  PRIMARY KEY (page_id, locale),
  UNIQUE (slug, locale)
);
```

**Routing (public Next site):**

- `apps/cms/app/[locale]/[slug]/page.tsx` — fetches published page from API.
- Default locale: `ru` (`DefaultLocale` in shared); redirect `/` → `/ru`.

**Fallback:** if `en` missing, API returns 404 or optional fallback to `ru` (product decision; document in API as `?fallback=ru`).

App strings (buttons, tabs) stay in **`@sol/shared` i18n keys** — CMS does not replace in-app copy except where we intentionally load CMS “remote copy” later.

---

## `data_scope`, preview, draft/publish

Same mental model as **`offer`** and **`venue`** ([features README](../apps/api/src/nest/features/README.md)):

| Viewer | Sees published content with `data_scope` |
|--------|------------------------------------------|
| Anonymous / customer (`real`) | `real` only |
| QA token (`sol_ds=qa`) | `real`, `qa` |
| Dev token (`sol_ds=dev`) | `real`, `qa`, `dev` |

**Draft / archived:**

- Public endpoints: **`published` only**.
- Moderator admin API: all statuses; filter by scope.
- **Preview in CMS:** Next.js preview route uses moderator JWT with `sol_ds=qa` (or `dev`) to render draft pages via `GET /admin/content/pages/:id/preview` returning merged locale + status (never expose draft on public GET).

**Publishing checklist (moderator):**

1. Both locales filled (or explicit “single-locale” flag for legal emergencies).
2. `data_scope = real` for production go-live.
3. `publish` action sets `published_at` and emits optional outbox event `cms_page_published` for CDN/ISR revalidation later.

QA content (`data_scope=qa`) never appears to retail users even if accidentally published — visibility still gated by JWT/cap.

---

## Tech stack: `apps/cms`

| Layer | Choice |
|-------|--------|
| Framework | **Next.js 15+ App Router** |
| Styling | **Tailwind CSS** |
| Content rendering | **Markdown** → `react-markdown` or MDX (MDX later) |
| API client | `fetch` + typed DTOs from `@sol/shared` (add `packages/shared/src/cms/*`) |
| Auth | Cookie session + API JWT (BetterAuth later) |
| Deploy | Static/SSR hybrid; env `CMS_PUBLIC_API_BASE_URL`, `CMS_SESSION_SECRET` |

### Suggested folder structure

```
apps/cms/
  app/
    (public)/
      [locale]/
        page.tsx              # home
        [slug]/page.tsx       # CMS page
        legal/[kind]/page.tsx
        faq/page.tsx
    (admin)/
      layout.tsx              # auth gate
      pages/
        page.tsx              # list
        [id]/edit/page.tsx
      faq/
      legal/
      moderation/             # Phase 5
        page.tsx
    api/
      auth/                   # session helpers (optional)
  components/
    admin/
    content/
  lib/
    api.ts                    # calls Nest
    auth.ts
    locale.ts
  middleware.ts               # locale prefix, admin protect
```

**Port (dev):** pick a fixed port (e.g. **8280**) in `package.json` to avoid clashing with client **8282** / venue **8281**.

---

## MVP slice vs later

### Build first (CMS MVP)

1. **Migration** `007_cms_content.sql` — `cms_page`, `cms_page_locale`, minimal `cms_legal`, `cms_faq`.
2. **API** — public GET + moderator CRUD/publish for pages + legal + FAQ.
3. **CMS** — moderator login (dev JWT), list/edit Markdown, publish.
4. **Public** — `/ru/privacy`, `/ru/terms`, `/ru/faq`, one landing page.
5. **Link from client/venue** — external URLs or in-app WebBrowser (already have `expo-web-browser`).

**Explicitly not in CMS MVP:** WYSIWYG builder, feature-flag UI, moderation queue, multi-tenant venue branding.

### Phase 5 add-on

- Moderation views in `(admin)/moderation` calling existing social submission APIs (to be built in API).
- Approve/reject triggers ledger via API only.

### Phase 6+ polish

- On-demand revalidation (`revalidatePath`) when page published.
- Sitemap, Open Graph metadata per locale.
- Optional feature-flag admin over `feature_flag` table.

---

## Security

| Topic | Policy |
|-------|--------|
| Secrets | CMS env: `SESSION_SECRET`, `API_BASE_URL` only — **no** Postgres URL in CMS |
| Publish | **`moderator` role** required on all `/admin/content/*` mutating routes |
| Public reads | No auth; strict `published` + `data_scope` filter |
| CORS | API allows CMS origin for browser JWT calls; public GET may be same-origin via Next SSR (preferred — no browser CORS for reads) |
| XSS | Render Markdown with sanitization; no raw HTML in MVP |
| Audit | `entity_audit_event` timeline via `GET /admin/audit`; copyable `traceId` → grep API logs; `updated_by_user_id` on CMS rows for last editor only |
| Preview | Draft only via admin/preview routes, never cache at CDN |
| Rate limit | Apply on public GET (Phase 7) |

---

## Open decisions (product)

1. **Public site host:** `sol.app` on CMS vs embedded WebView only — recommend **both**: CMS for SEO/legal, in-app WebView for deep links.
2. **Markdown vs block JSON** — Markdown MVP; revisit if marketing needs layouts.
3. **Moderation in CMS vs standalone** — recommend **CMS** for one admin entry point.
4. **Separate marketing role** — defer until non-engineers edit content without queue access.

---

## Related files

- [ROADMAP.md](../ROADMAP.md) — Phases 5–6
- [apps/api/src/nest/features/README.md](../apps/api/src/nest/features/README.md) — `data_scope`, feature flags
- [apps/cms/README.md](../apps/cms/README.md) — pointer to this doc
