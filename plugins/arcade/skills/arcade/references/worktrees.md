# Worktrees, servers and landing

Shorthand: `GAME=<games>/<Game>`, `WT=<games>/.worktrees/<Game>/<id>-<slug>`, branch `task/<id>-<slug>` (id lowercase: `t7-player-jump`), `TASK=<arcade>/scripts/task.sh`.

## Start a task (conductor)

1. `main` is clean and holds every landed task the new one `needs:`.
2. `$TASK start <Game> <id>-<slug>`. It creates the worktree and branch from `main`, writes the task's port into `$WT/.port` (dev `5200 + id`, preview 1000 above it) and installs dependencies. Done when it prints the worktree, branch and URLs.
3. Mark the board line `[~] (agent: <type>)` and start the agent with `$WT`, the branch and the port in its brief.

## Inside a task (agent)

- Every command runs with `$WT` as the working directory. The `.port` file there gives your dev server its own port; `npm run dev`, `npm run e2e` and `npm run preview` all read it. Leave `.port` alone.
- `npm run e2e` starts the dev server itself when none is up, and stops it when the tests end. A server you start by hand (`npm run dev`, `npm run preview`) is yours to stop, by its port: `kill $(lsof -t -i tcp:<port>)`.
- Captures and reports go to `<games>/.results/<Game>/`, outside the repo.
- Commit in small steps, each after a green `npm run check`.
- Finish with a clean `git status` and no process of yours running.

## Land a task (conductor, one at a time)

`$TASK land <Game> <id>-<slug>` runs these and stops at the first that fails:

1. **Evidence.** The branch has commits, the worktree is clean, nothing listens on the task's ports.
2. **Ownership.** `status.mjs owned <Game> <Tn>`: every changed file is inside `owns:`. A file outside goes back to the agent, or you widen `owns:` on the board when the change belongs to the task.
3. **Bring main in.** `git merge main` in the worktree. A conflict goes back to the task's agent with both sides named.
4. **Prove the merged result.** `npm ci`, `npm run check`, `npm run e2e`, `npm run build` on the merged tree.
5. **Advance main.** `git merge --ff-only`.
6. **Clear up.** Worktree and branch removed.

When the landed task changed `package.json` or the lockfile, run `npm ci` in the game folder on `main`: the landing installs in the worktree only, and a stale `node_modules` on `main` fails the next settings-lane check (seen 2026-12-21: `@types/three` one version behind).

Then open the captures the agent named, tick the board line, commit the board, and push `main` when the game has a remote. Done when `main` contains the task, the checks ran green on the merged tree, and the worktree is gone. Rerun the scan: a landing usually unblocks tasks.

`$TASK drop <Game> <id>-<slug>` removes the worktree of a task that never committed.

## Lanes

| Lane | Limit | Why |
|---|---|---|
| Builder | 4 agents in worktrees | Each runs a dev server and, during tests, a GPU-backed Chromium. Raise it only after watching `ps` on a real game |
| Path | One writer per `owns:` path; one writer per scene | Two writers on one scene file is a hand merge |
| Settings | One task at a time touching `package.json`, the lockfile, the config files, `index.html`, `scripts/` or `tests/`, run by the conductor on `main`, committed only after `npm run check && npm run e2e` both exit 0 (read the exit code, not the last lines of output) | Every worktree inherits them at creation. Worktrees already open pick a new dependency up when main is merged in at landing |
| Landing | One merge at a time | Each landing is tested against the main the next one will see |
| Device | One `browser-tester` or one measuring `arcade-reviewer` on this machine, across every session | One phone, one adb, and frame times are only true with the GPU to themselves. Start it when no builder is mid-test, or accept emulated numbers as rehearsal |
| Deploy | The conductor only, from `main` | `deploy.md` |

## Shared lanes

The Device lane belongs to the whole machine, not to this session: every other conductor (studio, foundry, arcade) draws on the same one, and `node <arcade>/scripts/lane.mjs` keeps the count (written `lane` below; call it in full).
- Before you start a `browser-tester`, or an `arcade-reviewer` that measures, take it, labelled with the game and task: `lane take device "<Game> <Tn>"`.
- `busy` (exit 1) names who holds the lane. Leave the task ready, start what else fits, and say so under *Next up*. Do not wait or poll.
- When the agent has reported, before you tick its task: `lane free <lane> "<label>"` with the same label.
- `lane list` shows every hold. A hold ends with the session that took it.

A `prop-maker` running only Blender or Baku, and an `arcade-reviewer` reading code, sit outside the builder lane's server count but inside its limit of four.
