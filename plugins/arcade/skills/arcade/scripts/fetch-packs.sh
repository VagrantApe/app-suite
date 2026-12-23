#!/bin/bash
# Fetches the community three.js skill packs arcade reads as references, each at the
# commit pinned in packs.lock.json, into <games>/.packs/. They are other people's
# work and are not shipped with this plugin, so the conductor runs this only after
# the owner has agreed to the download.
#
#   fetch-packs.sh            clone what is missing, move what is at another commit
#   fetch-packs.sh --check    change nothing; exit 0 when every pack is at its pin, 1 otherwise
#   fetch-packs.sh --list     print each pack's repo, commit and licence, and where it goes
#
# The games folder is the games_dir setting (lib/settings.mjs); --root <dir> overrides it.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
LOCK="$HERE/../packs.lock.json"
MODE=fetch; ROOT=""
while [ $# -gt 0 ]; do
  case "$1" in
    --check) MODE=check; shift ;;
    --list) MODE=list; shift ;;
    --root) ROOT="${2:?--root <dir>}"; shift 2 ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
done
[ -n "$ROOT" ] || ROOT="$(node "$HERE/lib/settings.mjs" games_dir)"
PACKS="$ROOT/.packs"

rows="$(node -e '
  const { packs } = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  for (const p of packs) console.log([p.name, p.repo, p.commit, p.license].join("\t"));
' "$LOCK")"

missing=0
while IFS=$'\t' read -r name repo commit license; do
  dir="$PACKS/$name"
  have="$(git -C "$dir" rev-parse HEAD 2>/dev/null || true)"
  case "$MODE" in
    list) printf '%s\n  from:    %s\n  commit:  %s\n  licence: %s\n  into:    %s\n' "$name" "$repo" "$commit" "$license" "$dir" ;;
    check)
      if [ "$have" = "$commit" ]; then echo "ok       $name"; else echo "missing  $name (${have:-not fetched}, want ${commit:0:7})"; missing=1; fi ;;
    fetch)
      if [ "$have" = "$commit" ]; then echo "ok       $name"; continue; fi
      if [ -z "$have" ]; then
        [ ! -e "$dir" ] || { echo "$dir exists and is not a git clone; move it away first" >&2; exit 1; }
        mkdir -p "$PACKS"
        git clone -q "$repo" "$dir"
      else
        [ -z "$(git -C "$dir" status --porcelain)" ] || { echo "$dir has local changes; not touching it" >&2; exit 1; }
        git -C "$dir" fetch -q origin
      fi
      git -C "$dir" -c advice.detachedHead=false checkout -q "$commit"
      echo "fetched  $name at ${commit:0:7}" ;;
  esac
done <<< "$rows"

[ "$MODE" != check ] || exit "$missing"
[ "$MODE" != fetch ] || echo "Packs are in $PACKS"
