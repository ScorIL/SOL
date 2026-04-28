# Realtime module (`apps/api/src/nest/realtime`)

## Purpose

Provide websocket (socket.io) realtime delivery.

## Design

- **Default mode**: send **signals** only (`{ kind: 'signal', type, entityId? }`), clients fetch the authoritative state via HTTP.
- **Hybrid exception**: staff order screens may receive `order_session_snapshot` messages for UI responsiveness.

## Rooms

- `user:<userId>`
- `venue:<venueId>`
- `order:<orderSessionId>`

## Rules

- Do not put business logic in the gateway.
- Room joining must be protected by ACL (future phase: `AuthorizationService`).
- Payloads must be role-safe; prefer signal→pull to keep ACL centralized in HTTP.
