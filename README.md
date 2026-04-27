# Synergy Of Links (SOL)

Monorepo with multi-root-friendly apps:

- `apps/client` — Expo mobile client (iOS/Android)
- `apps/venue` — Expo app for venues (mobile + web)
- `apps/cms` — Next.js + Tailwind CMS
- `apps/api` — backend API
- `packages/shared` — **pure TypeScript** shared contracts/utils (i18n keys, timezones, currencies, DTOs)
- `packages/config` — shared TS config presets

## Multi-root workflow (recommended)

Open only what you need:

- Client work: `apps/client` + `packages/shared`
- Venue work: `apps/venue` + `packages/shared`
- CMS work: `apps/cms` + `packages/shared`
- API work: `apps/api` + `packages/shared`
