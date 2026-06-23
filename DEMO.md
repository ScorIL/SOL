# Investor demo guide (Option 3 POC)

10-minute walkthrough for stakeholders. Requires local API + Postgres or a hosted demo environment.

## Before the demo

```bash
docker compose -f apps/api/docker-compose.test.yml up -d
yarn workspace @sol/api migrate
yarn seed:dev
yarn dev
```

From `seed:dev` output, save:

- `tokens.customer` → **client** app Account tab (dev JWT section)
- `tokens.staff` → **venue** app Account tab

CMS: log in at http://localhost:8280 and use your CMS dev token.

## Demo script

### 1. CMS — create & publish (2 min)

1. Open **Admin → Offers → New offer**
2. Select **SOL Demo Cafe**, keep tier template (T5/T4/T1 slots, ₽300 budget)
3. **Create draft offer** → open detail → **Publish**
4. Optional: show tier rules table and audit timeline

### 2. Client — discover & claim (3 min)

1. Open **client** app (simulator or TestFlight preview build)
2. **Offers** tab loads discovery feed automatically
3. Tap an offer card → **Claim**
4. **Activate order session** → order screen with QR

### 3. Venue — confirm (2 min)

1. Open **venue** app on second device/simulator
2. **Sessions → Scan customer QR** (or paste order id)
3. **Confirm & pay customer**

### 4. Client — wallet (1 min)

1. Return to client **Account** tab
2. Wallet balance updates (realtime `wallet_changed` or tap Refresh)
3. Order screen shows **Earned** amount after confirm

### 5. Edge cases (optional, 2 min)

- **Cancel claim** before activate (client Offers)
- **Open now** filter + timezone on discovery feed
- CMS **Archive** published offer

## TestFlight builds

After linking EAS project (`eas init` in each app):

```bash
# One-time: link both apps (requires `npx eas-cli login`)
./scripts/eas-init-all.sh

# Or per app:
yarn client:eas:init
yarn venue:eas:init

yarn client:eas:preview
yarn venue:eas:preview
```

Set `EXPO_PUBLIC_API_BASE_URL` to your demo API host in EAS secrets for device builds.

## Known limitations (call out honestly)

- Auth is minted JWT (BetterAuth = Phase 4)
- QR deeplink is unsigned MVP (`venue://order/<uuid>`)
- Money display assumes 2 minor units (RUB/USD/EUR)

## Ports

| Service | URL |
|---------|-----|
| API | http://127.0.0.1:3200 |
| CMS | http://localhost:8280 |
| Client Expo | http://localhost:8282 |
| Venue Expo | http://localhost:8281 |
