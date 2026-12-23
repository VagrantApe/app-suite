#!/bin/bash
# Worktree lifecycle for one arcade task. Conductor only.
#
#   task.sh start <Game> <id>-<slug>   worktree + branch + port + dependencies
#   task.sh land  <Game> <id>-<slug>   prove the merged tree, fast-forward main, clear up
#   task.sh drop  <Game> <id>-<slug>   remove a worktree whose branch has no commits
#
# <id> is the board id in lowercase: t7-player-jump. The games folder is the
# games_dir setting (lib/settings.mjs); ARCADE_GAMES_DIR overrides it.
set -euo pipefail

CMD="${1:?start | land | drop}"; GAME="${2:?game}"; TASK="${3:?<id>-<slug>, e.g. t7-player-jump}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(node "$HERE/lib/settings.mjs" games_dir)"
G="$ROOT/$GAME"; WT="$ROOT/.worktrees/$GAME/$TASK"; BR="task/$TASK"
ID="${TASK%%-*}"; N="${ID#t}"
[[ "$N" =~ ^[0-9]+$ ]] || { echo "task must start with t<number>-: $TASK" >&2; exit 2; }
[ -d "$G/.git" ] || { echo "$G is not a git repo" >&2; exit 2; }
step() { printf '\n== %s\n' "$*"; }
die() { echo "STOP: $*" >&2; exit 1; }

case "$CMD" in
start)
  [ -z "$(git -C "$G" status --porcelain)" ] || die "main has uncommitted changes"
  [ "$(git -C "$G" branch --show-current)" = main ] || die "$G is not on main"
  git -C "$G" worktree add -q -b "$BR" "$WT" main
  # Dev server on 5200+N, preview on 6200+N: unique per task id.
  echo $((5200 + N % 700)) > "$WT/.port"
  (cd "$WT" && npm ci --no-audit --no-fund --prefer-offline >/dev/null)
  echo "worktree: $WT"
  echo "branch:   $BR"
  echo "dev:      http://127.0.0.1:$(cat "$WT/.port")   preview: http://127.0.0.1:$(( $(cat "$WT/.port") + 1000 ))"
  ;;
land)
  step "Evidence"
  git -C "$G" log --oneline "main..$BR"
  [ -n "$(git -C "$G" log --oneline "main..$BR")" ] || die "$BR has no commits"
  [ -z "$(git -C "$WT" status --porcelain)" ] || die "worktree is dirty: $(git -C "$WT" status --porcelain | head -5)"
  PORT="$(cat "$WT/.port")"
  if lsof -t -i "tcp:$PORT" -i "tcp:$((PORT + 1000))" >/dev/null 2>&1; then die "a server is still running on port $PORT or $((PORT + 1000)): the agent did not shut down"; fi
  step "Ownership"
  node "$HERE/status.mjs" owned "$GAME" "$ID" || die "files outside owns: send it back, or widen owns: on the board"
  step "Bring main in"
  git -C "$WT" merge -q --no-edit main || die "merge conflict in $WT: back to the task's agent with both sides named"
  step "Prove the merged tree"
  (cd "$WT" && npm ci --no-audit --no-fund --prefer-offline >/dev/null && npm run check && npm run e2e && npm run build) || die "the merged tree is red"
  step "Advance main"
  git -C "$G" merge -q --ff-only "$BR"
  step "Clear up"
  git -C "$G" worktree remove --force "$WT"   # force: node_modules and .port are untracked
  git -C "$G" branch -d "$BR"
  echo "Landed $BR on main: $(git -C "$G" log --oneline -1)"
  echo "Now tick the board line and commit the board."
  ;;
drop)
  [ -z "$(git -C "$G" log --oneline "main..$BR" 2>/dev/null)" ] || die "$BR holds commits: keep the worktree, or land it"
  git -C "$G" worktree remove --force "$WT"
  git -C "$G" branch -d "$BR"
  echo "Dropped $BR"
  ;;
*) echo "unknown command $CMD" >&2; exit 2 ;;
esac
