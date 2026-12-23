#!/usr/bin/env bash
# Creates a new app from the kit.
#   create-app.sh <folder> "<Display Name>" [--apps <dir>] [--bundle-prefix com.yourname]
# e.g. create-app.sh trail_log "Trail Log" --bundle-prefix com.yourname
#      ->  <apps>/trail_log, slug trail-log, scheme/db traillog, bundle id com.yourname.traillog, icon glyph "T".
# Then: npm install, a generated placeholder icon set, git init + first commit.
#
# --apps and --bundle-prefix default to the apps_dir and bundle_prefix settings
# (FOUNDRY_APPS_DIR / FOUNDRY_BUNDLE_PREFIX, then ~/.config/foundry/settings.json).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KIT="$HERE/../kit"
SETTINGS="$HERE/../../foundry/scripts/lib/settings.mjs"
usage='usage: create-app.sh <folder> "<Display Name>" [--apps <dir>] [--bundle-prefix com.yourname]'

folder="" name="" apps="" prefix=""
while [ $# -gt 0 ]; do
  case "$1" in
    --apps) apps="${2:?$usage}"; shift 2 ;;
    --bundle-prefix) prefix="${2:?$usage}"; shift 2 ;;
    -*) echo "$usage" >&2; exit 2 ;;
    *) if [ -z "$folder" ]; then folder="$1"; elif [ -z "$name" ]; then name="$1"; else echo "$usage" >&2; exit 2; fi; shift ;;
  esac
done
[ -n "$folder" ] && [ -n "$name" ] || { echo "$usage" >&2; exit 2; }
[ -n "$apps" ] || apps="$(node "$SETTINGS" apps_dir)"
[ -n "$prefix" ] || prefix="$(node "$SETTINGS" bundle_prefix)"
apps="${apps/#\~/$HOME}"
dest="$apps/$folder"

[[ "$folder" =~ ^[a-z0-9][a-z0-9_-]*$ ]] || { echo "Folder \"$folder\" should be lowercase letters, digits, _ or -" >&2; exit 2; }
[[ "$prefix" =~ ^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$ ]] || {
  echo "No usable bundle prefix (\"$prefix\"). Pass --bundle-prefix com.yourname, or set bundle_prefix in the plugin's settings or ~/.config/foundry/settings.json." >&2
  exit 2
}
[ -f "$KIT/package.json" ] || { echo "No kit at $KIT" >&2; exit 1; }
[ ! -e "$dest" ] || { echo "$dest already exists" >&2; exit 1; }
mkdir -p "$apps"

rsync -a --exclude /node_modules --exclude /.git --exclude /.expo --exclude /ios --exclude /android --exclude /dist --exclude __pycache__ --exclude .DS_Store "$KIT/" "$dest/"

python3 -I - "$dest" "$name" "$prefix" <<'PY'
import re, sys
from pathlib import Path
dest, name, prefix = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
slug = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
ident = re.sub(r'[^a-z0-9]', '', name.lower())
if not ident or ident[0].isdigit():
    sys.exit(f'Display name "{name}" gives no usable bundle id')
glyph = next(ch for ch in name if ch.isalnum()).upper()
files = ['app.json', 'package.json', 'README.md', 'CONTEXT.md', 'docs/BUILD_NOTES.md',
         'src/app/_layout.tsx', 'src/constants/app.ts', 'src/constants/links.ts']
for rel in files:
    p = dest / rel
    s = p.read_text()
    s = s.replace('com.example.boilerplate', f'{prefix}.{ident}')
    s = s.replace('boilerplate.db', f'{ident}.db')
    s = s.replace('"scheme": "boilerplate"', f'"scheme": "{ident}"')
    s = s.replace('boilerplate', slug).replace('Boilerplate', name)
    p.write_text(s)
icons = dest / 'scripts/generate-icons.py'
icons.write_text(icons.read_text().replace("GLYPH = 'B'", f"GLYPH = '{glyph}'"))
print(f'name={name} slug={slug} id={ident} bundle={prefix}.{ident} glyph={glyph}')
PY

cd "$dest"
npm install --no-audit --no-fund --loglevel=error
# The kit pins the versions it was tested with. Move to the newest releases of the same Expo SDK,
# so the app starts with what expo-doctor expects today.
sdk="$(node -p "require('./package.json').dependencies.expo.replace(/[^0-9.]/g,'').split('.')[0]")"
npx expo install "expo@^$sdk.0.0" --fix >/dev/null 2>&1 || echo "NOTE: could not update the Expo packages (offline?). Run \`npx expo install --fix\` in the app later." >&2

# Placeholder icons with the new initial. Pillow comes from a throwaway venv if it isn't installed.
if python3 -c 'import PIL' 2>/dev/null; then
  python3 scripts/generate-icons.py
else
  venv="${TMPDIR:-/tmp}/new-app-icons-venv"
  [ -x "$venv/bin/python" ] || { python3 -m venv "$venv" && "$venv/bin/pip" install -q --disable-pip-version-check pillow; }
  "$venv/bin/python" -I scripts/generate-icons.py
fi

git init -q -b main
git add -A
git commit -q -m "Start $name from the foundry kit"
echo "Created $dest"

# The kit is tested on one Expo SDK. Say so when a newer one is out; the new-app skill does the upgrade.
kit_sdk="$sdk"
latest_sdk="$(npm view expo version 2>/dev/null | cut -d. -f1 || true)"
if [ -n "$latest_sdk" ] && [ "$latest_sdk" -gt "$kit_sdk" ] 2>/dev/null; then
  echo "NOTE: Expo SDK $latest_sdk is out; the kit is tested on SDK $kit_sdk. Upgrade this app with the expo:expo-upgrade skill before building features (new-app, step 2)."
fi
