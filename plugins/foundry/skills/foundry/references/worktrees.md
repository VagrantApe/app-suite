# Worktrees, landing and lanes

Proven with the kit on a Mac (2026-12-04): a worktree with a cloned `node_modules` passes `npm run check` and exports an Android bundle in 8 s.

Shorthand: `APP=<apps>/<app>`, `WT=<apps>/.worktrees/<app>/<id>-<slug>`, branch `task/<id>-<slug>` (id lowercase: `t7-log-screen`), `F=node <skills>/foundry/scripts/foundry.mjs`. **Base** is the app's `main`, or `master` when it has no `main`.

## Before the first task on an app

- The app is a git repository with `docs/PIPELINE.md`. An app with no git (the scan says `no git`) gets `git init` and a first commit only after the owner agrees.
- `$APP` is checked out on base. A scan line marked `OFF BASE` is the owner's work in progress: ask whether to finish or park that branch, and keep the pass to status for that app until it is back on base.
- Uncommitted files in `$APP` stay as they are. Tasks branch from base's last commit, so they do not see those files; say so when a task depends on them.

## Start a task (conductor)

```
$F start <app> <Tn> <slug>
```

It branches from base, creates `$WT`, clones `node_modules` from `$APP` (a copy-on-write clone on macOS; `npm ci` when the lockfiles differ or the clone fails) and copies the git-ignored `.env*` files. Done when it prints `Ready:`. Then mark the line `[~] (agent: <type>)` and put `$WT` in the brief.

## Inside a task (agent)

- Every command runs with `$WT` as its working directory. `$APP` belongs to the conductor and the device lane.
- The proof you can reach here is rungs 1 and 2 of `proof.md`: `npm run check`, then the bundle export. Metro, the emulator and the simulator are the device lane's.
- A package you need: `npx expo install <pkg>` inside `$WT`, only when `package.json` is in your `owns:`. Otherwise it goes in your report.
- Finish with every change committed and `git status` clean.

## Land a task (conductor, one at a time)

```
$F land <app> <Tn>
```

| Step | Checks | When it stops |
|---|---|---|
| 1 Evidence | the branch has commits; `$WT` is clean | exit 3: back to the agent |
| 2 Ownership | every changed file is inside `owns:` | exit 3: back to the agent, or widen `owns:` in PIPELINE.md when the change belongs to the task, commit, rerun |
| 3 Bring base in | merges base into the branch; `npm ci` when the lockfile moved | exit 4: conflict, merge aborted. Back to the task's agent with the file names |
| 4 Prove | `npm run check` on the merged tree | exit 5: back to the agent; the merge commit stays in `$WT` |
| 5 Advance | fast-forwards base | exit 6: uncommitted files in `$APP` are in the way; tell the owner which |
| 6 Clear up | removes `$WT`, deletes the merged branch | |

After `Landed`: open what the agent's report names (the files, the export result), tick the line, commit PIPELINE.md, and run `npm ci` in `$APP` when the script's NOTE asks. Then rescan: a landing usually unblocks tasks.

Sending a task back: continue the same agent with `SendMessage`, naming the exit reason and the files. Its worktree is still there.

A task abandoned with commits keeps its worktree and goes back to `[ ]` with a note. Removing an unmerged branch is the owner's step (the ground-rules hook blocks `git branch -D`).

## Lanes

| Lane | Limit | Why |
|---|---|---|
| Worktree | 4 writing agents at once, across all apps | Jest, tsc and Metro exports each use every core |
| Path | One writer per `owns:` path | The scan refuses a task whose paths overlap one in flight |
| Config | One task per app touching `package.json`, `package-lock.json`, `app.json`, `eas.json`, `plugins/**` or `modules/**` (`native-builder`, or an exclusive `app-builder` running `expo-refactor` with `owns: **`) | Every worktree inherits them at creation; two lockfile edits never merge cleanly, and `expo-refactor` touches the whole app |
| Landing | One at a time, and never while a `device-tester` is walking that app | Each landing is tested against the base the next one sees; a landing under Metro reloads the app mid-walk |
| Device | One `device-tester` for the whole machine, run from `$APP` on base | One emulator, one Metro port. Both are shut down when the walk ends |
| Build | One local release build (`gradlew`, `xcodebuild`) at a time on this machine, from `$APP` on base | They saturate the machine. EAS cloud builds sit outside this lane: the agent returns the build id and the next pass collects it |

## Shared lanes

The Device and Build lanes belong to the whole machine, not to this session: every other conductor (studio, foundry, arcade) draws on the same ones, and `node <skills>/foundry/scripts/lane.mjs` keeps the count (written `lane` below; call it in full).
- Before you start an agent, take what it will hold, labelled with the app and task: `lane take device "<app> <Tn>"` for a `device-tester`; `lane take build "<app> <Tn>"` for a `native-builder` whose task runs a local release build, and tell it in the brief that the build lane is its own.
- `busy` (exit 1) names who holds the lane. Leave the task ready, start what else fits, and say so under *Next up*. Do not wait or poll.
- When the agent has reported, before you tick its task: `lane free <lane> "<label>"` with the same label.
- `lane list` shows every hold. A hold ends with the session that took it.

Agents that write nothing in the repo (`device-tester`, `release-reviewer`, `app-researcher`, a `store-kit` doing only RevenueCat or Play API work) need no worktree and no `owns:`.
