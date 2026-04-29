# Venue module (`apps/api/src/nest/venue`)

## Purpose

Venue-facing HTTP handlers.

## Current scope

- Read venue by id (`GET /venues/:venueId`)
- Guarded by:
  - `DebugAuthGuard` (AuthN in debug mode)
  - `VenueAccessGuard` (ACL via `AuthorizationService`)

## Out of scope

- Offer CRUD and venue management workflows (to be added in business phases)
- Staff shift management endpoints

## Rules

- No direct ACL logic in controller methods.
- Use `AuthorizationService` through guards for access decisions.
