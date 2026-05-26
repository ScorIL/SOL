#!/usr/bin/env bash
# Enforce domain-audit conventions on staged API files.
set -euo pipefail

root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$root"

STAGED="$(git diff --cached --name-only --diff-filter=ACM 2>/dev/null || true)"
if [ -z "$STAGED" ]; then
  exit 0
fi

fail=0

sql_mut_pattern='INSERT INTO|UPDATE [a-z_]+ SET|DELETE FROM'

while IFS= read -r file; do
  [ -z "$file" ] && continue
  [ -f "$file" ] || continue

  # Controllers must not run SQL mutations
  if [[ "$file" =~ apps/api/src/nest/.*\.controller\.ts$ ]]; then
    if grep -qE "$sql_mut_pattern" "$file"; then
      echo "error: $file — controllers must not contain SQL mutations (use domain services + DomainTx + audit)"
      fail=1
    fi
  fi

  # Domain / ledger sources with mutations need audit or explicit exempt
  if [[ "$file" =~ apps/api/src/(nest|ledger)/.*\.ts$ ]] \
    && [[ ! "$file" =~ (test/|\.test\.|outbox\.worker|outbox\.service|migrator) ]]; then
    if grep -qE "$sql_mut_pattern" "$file"; then
      if grep -qE 'audit:exempt|audit\.record|\.audit\.record|creditBonusInTx|DomainTxService|domainTx\.run' "$file"; then
        :
      else
        echo "error: $file — domain SQL mutation without audit (add audit.record, creditBonusInTx, DomainTx, or // audit:exempt <reason>)"
        fail=1
      fi
    fi
  fi
done <<< "$STAGED"

if [ "$fail" -ne 0 ]; then
  echo ""
  echo "See .cursor/rules/domain-audit.mdc and apps/api/src/nest/audit/README.md"
  exit 1
fi

exit 0
