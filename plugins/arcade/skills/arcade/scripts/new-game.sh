#!/bin/bash
# Creates a three.js game ready for parallel agent work: the arcade template,
# dependencies, the Playwright browser, git + LFS, a green check, first commit.
#
# Usage: new-game.sh <Name> [--root <dir>]
#   <Name> is the folder name, PascalCase (e.g. SkyHopper). The games folder is the
#   games_dir setting (lib/settings.mjs) unless --root is given.
#
# Local only: no git remote and no Cloudflare project. The conductor adds the
# remote once the owner has approved the concept.
set -euo pipefail

NAME="${1:?game folder name, PascalCase}"; shift
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(node "$HERE/lib/settings.mjs" games_dir)"
while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$2"; shift 2 ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
done
[[ "$NAME" =~ ^[A-Z][A-Za-z0-9]+$ ]] || { echo "name must be PascalCase letters and digits: $NAME" >&2; exit 2; }

TEMPLATE_DIR="$HERE/../template"
INSPECTOR="$ROOT/.packs/threejs-game-skills/skills/threejs-qa-release/scripts/inspect-threejs-canvas.mjs"
P="$ROOT/$NAME"
SLUG="$(printf '%s' "$NAME" | sed -E 's/([a-z0-9])([A-Z])/\1-\2/g' | tr '[:upper:]' '[:lower:]')"
step() { printf '\n== %s\n' "$*"; }

command -v git-lfs >/dev/null || { echo "git-lfs is missing: brew install git-lfs" >&2; exit 1; }
[ -f "$INSPECTOR" ] || { echo "The canvas inspector comes from the threejs-game-skills pack, which is not fetched yet. Run $HERE/fetch-packs.sh (it downloads three community packs into $ROOT/.packs; ask the owner first)." >&2; exit 1; }
[ -e "$P" ] && { echo "$P already exists" >&2; exit 1; }

step "Lay in the template as $P"
mkdir -p "$ROOT/.results/$NAME/shots" "$ROOT/.results/$NAME/device" "$ROOT/.worktrees/$NAME"
cp -R "$TEMPLATE_DIR/." "$P"
find "$P" -name .DS_Store -delete
cp "$INSPECTOR" "$P/scripts/inspect-canvas.mjs"
cd "$P"
# The pack's inspector reads a WebGL context; this adds the WebGPU backend and adapter report.
patch -p1 -s < "$HERE/inspect-webgpu.patch" || { echo "inspect-webgpu.patch no longer applies to the pack's inspector (is the pack at its pinned commit? fetch-packs.sh --check)" >&2; exit 1; }
sed -i '' "s/__GAME__/$NAME/g; s/__SLUG__/$SLUG/g" package.json index.html game.config.ts CLAUDE.md docs/BOARD.md src/core/tsl/tsl.spec.ts

step "Git and LFS"
git init -q -b main
git lfs install --local >/dev/null

step "Dependencies and the Playwright browser"
npm install --no-audit --no-fund
npx playwright install --no-shell chromium

step "Check: typecheck, boundaries, unit tests, browser boot"
npm run check
npm run e2e
npm run build

step "First commit"
git add -A
git commit -q -m "Scaffold $NAME for arcade"
git log --oneline -1
echo
echo "Ready: $P"
