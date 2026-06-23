#!/usr/bin/env bash
# Push feat/investor-poc and open a GitHub PR. Requires: gh auth login, git remote origin.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BRANCH="${1:-feat/investor-poc}"
BASE="${2:-main}"

if ! git remote get-url origin &>/dev/null; then
  echo "No git remote 'origin'. Add one first, e.g.:"
  echo "  git remote add origin git@github.com:ORG/SOL.git"
  exit 1
fi

if ! gh auth status &>/dev/null; then
  echo "GitHub CLI not authenticated. Run: gh auth login"
  exit 1
fi

git checkout -B "$BRANCH"
git push -u origin "$BRANCH"

gh pr create --base "$BASE" --head "$BRANCH" --title "feat: investor-grade offer POC (Option 3)" --body "$(cat <<'EOF'
## Summary

- **API**: offer tier rules, claims, discovery filters, cancel claim, wallet read, compensation payout on confirm
- **Expo client**: discovery feed, card UI, claim/activate/cancel, wallet realtime, QR order session
- **Expo venue**: offer create/publish, staff sessions, QR scan, confirm payout
- **CMS**: offer create with tier rules editor, detail/publish/archive, venue detail + JWT mint
- **Packaging**: `DEMO.md` investor script, EAS preview configs, `formatMoneyMinor` in `@sol/shared`

## Test plan

- [ ] `docker compose -f apps/api/docker-compose.test.yml up -d && yarn workspace @sol/api migrate && yarn seed:dev`
- [ ] `yarn workspace @sol/api test` (48 tests)
- [ ] CMS: Admin → Offers → New offer → Publish
- [ ] Client: Offers → claim → activate → QR
- [ ] Venue: Scan QR → Confirm → client wallet updates
- [ ] Follow full script in `DEMO.md`

## EAS / TestFlight (post-merge)

```bash
yarn client:eas:init   # once per app, requires expo login
yarn venue:eas:init
# Set EXPO_PUBLIC_API_BASE_URL in EAS secrets for device builds
yarn client:eas:preview
yarn venue:eas:preview
```
EOF
)"

echo "PR opened."
