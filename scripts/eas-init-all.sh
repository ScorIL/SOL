#!/usr/bin/env bash
# Link both Expo apps to EAS projects. Requires: npx eas-cli login (or EXPO_TOKEN).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if ! npx eas-cli whoami &>/dev/null; then
  echo "Not logged in to Expo. Run one of:"
  echo "  npx eas-cli login"
  echo "  export EXPO_TOKEN=...   # CI / non-interactive"
  exit 1
fi

echo "→ Linking @sol/client"
(cd apps/client && npx eas-cli init --non-interactive)

echo "→ Linking @sol/venue"
(cd apps/venue && npx eas-cli init --non-interactive)

echo "Done. app.json files now contain extra.eas.projectId."
echo "Preview builds: yarn client:eas:preview && yarn venue:eas:preview"
