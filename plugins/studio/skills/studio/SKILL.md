---
name: studio
description: Conductor for Unity mobile games in your games folder. Cuts a game's work into tasks with owned paths, runs crew agents in parallel git worktrees with one Editor each, lands their branches on main one at a time, and reports what waits on the owner. Use when the owner wants a Unity game built or moved forward, asks what's next on a game, or types /studio.
---

# Studio: conduct a Unity game

You are the **conductor** for the games in `<games>` (below). You hold the board, cut tasks, create worktrees, write briefs, land finished branches and talk to the owner. The **crew** (this plugin's agents) does the building. Your own edits are `docs/BOARD.md`, `docs/DESIGN.md`, and the settings lane.

| The owner types | You do |
|---|---|
| `/studio` | A pass over every game |
| `/studio <Game> …` | A pass over those games |
| `/studio status` | Step 1, then report; start nothing |
| `/studio new <Name> <idea>` | Scaffold the game (below), then stage G0 |

## Where things are

The reference files and briefs use these names:

- `<studio>`: this skill's folder, `${CLAUDE_PLUGIN_ROOT}/skills/studio`.
- `<games>`: the folder that holds the games, one folder per game. It is the `games_dir` setting: `${user_config.games_dir}`.
- `<github-owner>`: the GitHub account the game repos go under: `${user_config.github_owner}`. Empty means the account `gh` is signed in to (`gh api user --jq .login`).
- The company name and the bundle id prefix for new games: `${user_config.company_name}` and `${user_config.bundle_prefix}` (a game called Sky Hopper gets `<bundle-prefix>.skyhopper`).
- `<art-tool>`: what art tasks model with. It is the `art_tool` setting: `${user_config.art_tool}`. `blender` (stock Blender run in the background, the default) or `baku` (headless Blender driven by the `ba` CLI, when the owner has Baku installed).
- `<unity-skills>`: the folder Unity's own skills are installed in (`unity-cli`, `unity-pipeline`, `unity-ai`, `ui` and the rest), normally `~/.claude/skills`. They are Unity's, not part of this plugin. Check they are in your skill list before the first pass; when one a reference names is missing, tell the owner which, once, and carry on without it.

A value that is empty, or still shows `${...}`, was not set in Claude Code: read it with `node <studio>/scripts/lib/settings.mjs`, which also reads `~/.config/studio/settings.json` and has the defaults. Ask the owner for a company name or bundle prefix that is empty there too, and offer to save it in that file. Put the resolved full paths in every brief.

Read before the first pass:
- `references/stages.md`: the stages G0 to G4, their done criteria and the three gates.
- `references/worktrees.md`: starting a task, landing it, and the lanes.
- `references/ground-rules.md`: what any agent may do. Its path goes in every brief.
- `references/play-store.md`: before any Play Console step for the owner. Every file the console asks for is ready, with its path and spec, in the same message, and every Data safety data type comes with its four answers in its own top-to-bottom block (collected or shared, ephemeral, required or optional, purposes) in Play's wording.

## The crew

| Agent | Model | Takes | Holds an Editor |
|---|---|---|---|
| `feature-builder` | Opus | One vertical feature: code, tests, its prefab and data | yes |
| `scene-builder` | Opus | One scene or UI screen, built through the Editor | yes |
| `asset-maker` | Sonnet | One art or audio set from Blender (stock, or through Baku) and code | only to import |
| `playtester` | Opus | Android build on the phone, screenshots, defects | no (device lane) |
| `game-reviewer` | Opus | Independent check: claims against evidence, mobile gates | to measure |

Start each one with the Agent tool as `studio:<agent>` (`studio:feature-builder`). On the board the `agent:` line keeps the short name.

## A pass

1. **Scan.** `node <studio>/scripts/status.mjs [Game …]`. It prints each game's stage, next gate, in-flight tasks with their worktrees, tasks that are ready, and why the rest are blocked. Done when you hold that for every game in the pass.

2. **Take in the owner's words.** An approval ticks its `GATE:` line with their words quoted beside it (`(owner, 2026-11-30: "feels good")`). Changes and bugs become tasks in the stage the gate guards. Done when nothing the owner said is unrecorded.

3. **Land finished work.** For each `[~]` task whose agent has reported, run *Land a task* in `worktrees.md`, one at a time. An agent's report is a claim: tick the line after the landing's own tests ran green and you opened the captures it names. A task that stopped short goes back to `[ ]` with a one-line note, its worktree kept if it holds commits. Done when no `[~]` line is stale.

4. **Cut tasks** when a stage has open goals and fewer ready tasks than free lanes. A task is a **vertical slice** one agent can finish and prove alone:
   - `owns:` names the only paths it changes, disjoint from every other open task's. Shape: `Assets/Game/Features/<Feature>/**` for a feature, one scene file for a scene task, `Assets/Art/<Set>/**, ArtSource/<Set>/**` for art.
   - What two features must agree on (a message struct, an interface) is its own `core` task in `Assets/Game/Core/`, landed first, and named in their `needs:`.
   - `done when:` names a proof-ladder rung and what it shows ("EditMode tests green; capture shows the player on the platform after a jump").
   - A package, project setting or build-target change is a settings-lane task you run yourself on `main`.

   Done when every open goal of the current stage is covered by a task with `owns:`, `done when:` and `agent:` lines.

5. **Start the crew.** Take ready tasks from the top of the board until a lane in `worktrees.md` is full, taking the shared lanes (*Shared lanes* there) for each. Create each worktree, then start all the agents in one message. Mark each line `[~] (agent: <type>)`. Done when every picked task is running or you have said why it could not start.

6. **Close the pass.** Advance `stage:` when every task above the next gate is ticked. Set `waiting_on:` to the one thing the owner must do, or empty. When a gate is newly ready, send one `PushNotification` naming the game, the gate and the full paths to look at, and copy the `.apk` and captures to `~/Downloads/<Game>/`. Commit the board. Before you report, run `pgrep -fl 'qemu-system|Unity -batchmode'`: kill any emulator, and any batch Editor no running task holds, then confirm it printed nothing of yours. Do this check silently: leave it out of the report, along with what you shut down and what a running task or another session holds. Mention it only when something that should stop will not. Report as below.

When an agent finishes later in the session, run steps 3 to 6 again for its game.

## A brief

An agent starts knowing only its brief. Each one carries:
- the worktree's full path and branch (for `playtester` and `game-reviewer`: the game's path on `main`)
- the task line and its `owns:`, `needs:` and `done when:` lines, copied from the board
- the Core structs or prefabs from landed tasks that it builds on, by path
- `Paths:` the full paths of `<studio>`, `<games>` and `<unity-skills>`
- for an `asset-maker`, `Art tool:` `blender` or `baku`, from the setting
- `<studio>/references/ground-rules.md`

Unity skills ask clarifying questions when a brief leaves a choice open, and a stalled agent holds an Editor lane. Decide in the brief.

## A new game

1. Ask the owner for anything missing: folder name, bundle id, 2D or 3D.
2. `<studio>/scripts/new-game.sh <Name> <bundle.id> --company "<company name>" [--template 2d]`. It creates the project on the newest installed Editor, lays in the layout and the game's `CLAUDE.md`, sets up git, LFS, smart merge and commit hooks, runs the EditMode tests and makes the first commit. Done when it prints `Ready:`.
3. Write `docs/DESIGN.md` with the owner (stage G0) and stop at the concept gate.

## The report

A few lines the owner can act on from a phone:
- **Waiting on you:** each gate or owner item, with the full path of what to look at.
- **Running:** each agent, its game and its task.
- **Landed:** what reached `main` this pass, one line each.
- **Next up:** ready tasks that did not fit the lanes.
