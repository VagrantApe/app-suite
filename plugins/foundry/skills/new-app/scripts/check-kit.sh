#!/usr/bin/env bash
# Proves the kit still makes a working app: scaffolds a throwaway one, then runs
# `npm run check` (typecheck, lint, tests) and `npx expo-doctor` on it.
#   check-kit.sh [--keep]     --keep leaves the app in place and prints its path
# Run it after changing kit/, and when a new Expo SDK comes out.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tmp="$(mktemp -d "${TMPDIR:-/tmp}/kit-check.XXXXXX")"
[ "${1:-}" = "--keep" ] || trap 'rm -rf "$tmp"' EXIT

"$HERE/create-app.sh" kit_check "Kit Check" --apps "$tmp" --bundle-prefix com.example
cd "$tmp/kit_check"
left="$(git grep -n -i -E 'boilerplate' -- . ':!package-lock.json' || true)"
[ -z "$left" ] || { echo "The kit's own name is still in the new app:"; echo "$left"; exit 1; }
npm run check
npx --yes expo-doctor
echo "Kit OK: $(node -p "'Expo SDK ' + require('./node_modules/expo/package.json').version")${1:+ (kept at $tmp/kit_check)}"
