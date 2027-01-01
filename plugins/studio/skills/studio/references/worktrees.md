# Worktrees, Editors and landing

Proven on an M5 Mac with 32 GB (Unity 6000.6.11f1) with a two-worktree run: worktree created in 1.5 s, two headless Editors ready together in 31 s, about 2.2 GB of memory per Editor on an empty project.

Shorthand: `GAME=<games>/<Game>`, `WT=<games>/.worktrees/<Game>/<id>-<slug>`, branch `task/<id>-<slug>` (id lowercase: `t7-player-jump`).

## Start a task (conductor)

1. `main` is clean and holds every shared parent folder the task will write under (two tasks that each create the same folder each mint its `.meta`).
2. Create the worktree with a seeded `Library`:
   ```
   unity vcs git worktree add task/<id>-<slug> $GAME --output-dir $WT --seed cache --no-register --yes --format json
   ```
   Done when the JSON reports `"errors": []` and `git -C $GAME worktree list` shows the branch.
3. Mark the board line `[~] (agent: <type>)` and start the agent with `$WT` in its brief.

## Inside a task (agent)

- Open your Editor: `unity open $WT --batchmode --until-ready`. The "not found in the Hub project registry" warning is expected.
- Pin every call: `UNITY_PROJECT_PATH=$WT unity …`. An unpinned call with two Editors up fails with `AMBIGUOUS_EDITOR`; a wrongly pinned one edits someone else's game.
- A batch Editor starts on an empty untitled scene. Open the scene you mean before touching objects: `EditorSceneManager.OpenScene("Assets/…unity")`.
- `unity test` starts its own Editor and refuses an open project. Close yours first (`unity close $WT`), or use `unity command test run` in the open one.
- Git operations that change files under the Editor (merge, checkout, pull) happen with the Editor closed.
- Finish with `unity close $WT`, a clean `git status`, and every commit made through the hooks.

## Land a task (conductor, one at a time)

1. **Evidence.** `git -C $GAME log --oneline main..task/<id>-<slug>` shows the commits the agent reported; `git -C $WT status --porcelain` is empty; `unity editors running` does not list `$WT`.
2. **Ownership.** `node <studio>/scripts/status.mjs owned <Game> <Tn>` exits 0. A file outside `owns:` goes back to the agent, or you widen `owns:` on the board when the change belongs to the task.
3. **Bring main in.** `git -C $WT merge main`. On a conflict: `unity vcs conflicts --json` (cwd `$WT`) lists what `UnityYAMLMerge` can settle, `unity vcs resolve --all` settles it. A conflict left after that goes back to the task's agent with both sides named.
4. **Prove the merged result.** `unity test $WT --mode EditMode --output <games>/.results/<Game>/<id>-editmode.xml --timeout 900`, then `--mode PlayMode` when the game has PlayMode tests. Exit 0 passes; 8 is failing tests; 6 is no verdict (compile error or crash).
5. **Advance main.** `git -C $GAME merge --ff-only task/<id>-<slug>`.
6. **Clear up.** `unity vcs git worktree remove $WT --yes`, `git -C $GAME branch -d task/<id>-<slug>`, tick the board line, commit the board.

Done when `main` contains the task, the tests ran green on the merged tree, and the worktree is gone. Then rerun the scan: a landing usually unblocks tasks.

## Lanes

| Lane | Limit | Why |
|---|---|---|
| Editor | 4 agents holding an Editor, across every session; 2 while a build runs | Memory and CPU. Raise it only after watching `ps` on a real game |
| Path | One writer per `owns:` path; one writer per scene or prefab | YAML merges are a fallback, not a plan |
| Settings | One task at a time touching `ProjectSettings/` or `Packages/`, run by the conductor on `main` with no task in flight that needs the same setting | Every worktree inherits them at creation; a build-target switch reimports everything |
| Landing | One merge at a time | Each landing is tested against the main the next one will see |
| Build | One player build at a time on this machine, from `main` | IL2CPP and Gradle saturate the machine |
| Device | One `playtester` on this machine, across every session | One phone, one adb. Any emulator it starts is shut down when the walk ends |

## Shared lanes

The Editor, Build and Device lanes belong to the whole machine, not to this session: every other conductor (studio, foundry, arcade) draws on the same ones, and `node <studio>/scripts/lane.mjs` keeps the count (written `lane` below; call it in full).
- Before you start an agent, take what it will hold, labelled with the game and task: `lane take editor "<Game> <Tn>"` for each agent that holds an Editor; `lane take build "<Game> <Tn>"` and `lane take device "<Game> <Tn>"` for a `playtester`; `lane take device …` for a `game-reviewer` that measures on the phone.
- `busy` (exit 1) names who holds the lane. Leave the task ready, start what else fits, and say so under *Next up*. Do not wait or poll.
- When the agent has reported, before you land its task: `lane free <lane> "<label>"` with the same label.
- `lane list` shows every hold. A hold ends with the session that took it.

Agents that hold no Editor (an `asset-maker` running only Blender or Baku, a `game-reviewer` reading code) sit outside the Editor lane.
