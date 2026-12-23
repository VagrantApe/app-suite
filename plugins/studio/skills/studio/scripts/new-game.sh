#!/bin/bash
# Creates a Unity 6 mobile game ready for parallel agent work:
# project, studio layout, git + LFS, smart merge, commit hooks, first commit.
#
# Usage: new-game.sh <Name> <bundle.id> [--company "Name"] [--template 3d|2d]
#                    [--root <dir>] [--existing]
#   --company and --root default to the company_name and games_dir settings
#   (lib/settings.mjs: STUDIO_*, then ~/.config/studio/settings.json).
#   --existing  lay the studio setup over a project that is already at <root>/<Name>
#
# Local only: no Unity Cloud link and no git remote. The conductor adds the
# remote once the owner has approved the concept.
set -euo pipefail

NAME="${1:?game folder name}"; BUNDLE="${2:?bundle id, e.g. com.yourname.mygame}"; shift 2
HERE="$(cd "$(dirname "$0")" && pwd)"
COMPANY="$(node "$HERE/lib/settings.mjs" company_name)"; TEMPLATE="3d"; ROOT="$(node "$HERE/lib/settings.mjs" games_dir)"; EXISTING=0
while [ $# -gt 0 ]; do
  case "$1" in
    --company) COMPANY="$2"; shift 2 ;;
    --template) TEMPLATE="$2"; shift 2 ;;
    --root) ROOT="$2"; shift 2 ;;
    --existing) EXISTING=1; shift ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
done

UNITY="${UNITY:-$HOME/.unity/bin/unity}"
U() { "$UNITY" --no-banner --non-interactive "$@"; }
[ -n "$COMPANY" ] || { echo "No company name. Pass --company \"Name\", or set company_name in the plugin's settings or ~/.config/studio/settings.json." >&2; exit 2; }
[ -x "$UNITY" ] || command -v "$UNITY" >/dev/null || { echo "The unity CLI is not at $UNITY. Install it, or set UNITY to its path." >&2; exit 1; }
TEMPLATE_DIR="$HERE/../template"
P="$ROOT/$NAME"
step() { printf '\n== %s\n' "$*"; }

command -v git-lfs >/dev/null || { echo "git-lfs is missing: brew install git-lfs" >&2; exit 1; }

if [ "$EXISTING" = 0 ]; then
  [ -e "$P" ] && { echo "$P already exists" >&2; exit 1; }
  EDITORS_DIR="${UNITY_EDITORS_DIR:-/Applications/Unity/Hub/Editor}"   # the Hub's default on a Mac
  [ -d "$EDITORS_DIR" ] || { echo "No Unity Editors in $EDITORS_DIR. Install one with Unity Hub, or set UNITY_EDITORS_DIR." >&2; exit 1; }
  EDITOR_VERSION="$(ls "$EDITORS_DIR" | sort -V | tail -1)"
  step "Create $NAME with Unity $EDITOR_VERSION"
  mkdir -p "$ROOT"
  U projects create "$NAME" --output-dir "$ROOT" --editor-version "$EDITOR_VERSION" \
    --template "$TEMPLATE" --no-cloud --quiet
fi
[ -f "$P/ProjectSettings/ProjectVersion.txt" ] || { echo "$P is not a Unity project" >&2; exit 1; }

step "Lay in the studio layout"
# -n: a file the project already has stays as it is
(cd "$TEMPLATE_DIR" && find . -type f ! -name .DS_Store -print0) | while IFS= read -r -d '' f; do
  mkdir -p "$P/$(dirname "$f")"
  [ -e "$P/$f" ] || cp "$TEMPLATE_DIR/$f" "$P/$f"
done
sed -i '' "s/__GAME__/$NAME/g" "$P/CLAUDE.md" "$P/docs/BOARD.md"
grep -q '"com.unity.pipeline"' "$P/Packages/manifest.json" || U pipeline install --project-path "$P" --no-skill

step "Git and LFS"
cd "$P"
[ -d .git ] || git init -q -b main
git lfs install --local >/dev/null
git lfs track "*.psd" "*.fbx" "*.glb" "*.blend" "*.wav" "*.mp3" "*.ogg" "*.png" "*.jpg" "*.tga" "*.exr" "*.ttf" "*.otf" "*.mp4" >/dev/null

step "Open a headless Editor: import the layout, write .meta files, set identifiers"
U open "$P" --batchmode --until-ready --timeout 900
trap 'U close "$P" >/dev/null 2>&1 || true' EXIT
UNITY_PROJECT_PATH="$P" U command script eval "
UnityEditor.PlayerSettings.companyName = \"$COMPANY\";
UnityEditor.PlayerSettings.productName = \"$NAME\";
UnityEditor.PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.Android, \"$BUNDLE\");
UnityEditor.PlayerSettings.SetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.iOS, \"$BUNDLE\");
UnityEditor.AssetDatabase.SaveAssets();
return UnityEditor.PlayerSettings.GetApplicationIdentifier(UnityEditor.Build.NamedBuildTarget.Android);"
UNITY_PROJECT_PATH="$P" U recompile --format json
U close "$P"
trap - EXIT

step "Smart merge and commit hooks"
U vcs merge-setup "$P"
U vcs hooks install "$P"

step "EditMode tests"
mkdir -p "$ROOT/.results/$NAME"
U test "$P" --mode EditMode --output "$ROOT/.results/$NAME/scaffold-editmode.xml" --timeout 900

step "First commit"
git add -A
git commit -q -m "Scaffold $NAME for studio"
git log --oneline -1
echo
echo "Ready: $P"
