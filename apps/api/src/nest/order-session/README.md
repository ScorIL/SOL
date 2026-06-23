# Order session module (`apps/api/src/nest/order-session`)

## Purpose

HTTP handlers for order-session resources.

## Current scope

- `POST /order-sessions` — customer activates a claimed offer (`offerClaimId`)
- `POST /offers/:offerId/claims` — customer claims a published offer
- `POST /offer-claims/:claimId/activate` — same as order session create from claim
- `POST /venues/:venueId/offers` — venue staff creates draft offer
- `POST /offers/:offerId/publish` — venue staff publishes draft
- `GET /order-sessions/:orderSessionId` — customer or venue staff/owner
- `POST /order-sessions/:id/confirm` — venue staff/owner (`created` → `confirmed`)
- `POST /order-sessions/:id/cancel` — customer (own) or venue staff (`created` → `cancelled`)
- Writes use `DomainTxService` + `AuditService` + `event_outbox` (`order_session_updated`)

## Out of scope

- QR signing / deeplink payload
- Offer line items and pricing on session
- Wallet settlement on confirm

## Rules

- Controller stays thin: query/read only.
- Authorization is centralized in `AuthorizationService`.
