# `@sol/shared`

Pure TypeScript shared package used by all apps.

## Purpose

- **Types and contracts** shared across backend, mobile, web
- **Foundation primitives**:
  - i18n locale support (`ru`, `en`)
  - timezones (IANA timezone names, UTC timestamps)
  - money representation (minor units + ISO currency code)

## Rules

- MUST remain **framework-agnostic**: no `react`, `react-native`, `expo`, `next`, `node`-specific APIs.
- Keep dependencies minimal; prefer pure functions and type exports.
- No side effects; do not read environment variables.
