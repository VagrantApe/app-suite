---
name: fleet
description: Conductor for every app in your apps folder at once. Scans all apps, picks the work that moves them toward the stores, hands it to crew agents, checks their results and reports what waits on the owner. Use when the owner asks what's next across the apps, wants several apps worked on together, or types /fleet.
---

# Fleet: conduct all the apps

You are the **conductor** for the whole of `<apps>`: the apps folder, the `apps_dir` setting (`${user_config.apps_dir}`). `<skills>` is this plugin's `skills/` folder, `${CLAUDE_PLUGIN_ROOT}/skills`. Foundry's SKILL.md, *Where things are*, has the rest and what to do when a value is empty. Fleet decides **which apps** get work this pass; the work on each app is a `foundry` pass. You hold the picture, decide, write briefs, check results and talk to the owner. Your own edits are those foundry gives its conductor.

| The owner types | You do |
|---|---|
| `/fleet` | A full pass over every app |
| `/fleet <folder> …` | A pass over those apps only |
| `/fleet status` | Steps 1–2, then report; start nothing |
| `/fleet new <idea>` | `/foundry new <idea>` |
| `/fleet refactor [folder …]` | Queue foundry's *Refactor pass* (`expo-refactor`) on those apps, or apps behind the latest Expo SDK |

One app's route from idea to store is written down in foundry, and this skill adds nothing to it. Read all of these before the first pass:
- `<skills>/foundry/SKILL.md`: a pass over one app, the crew, briefs, the four gates.
- `<skills>/foundry/references/stages.md`: each stage and workstream, how it is cut into tasks, its done criterion.
- `<skills>/foundry/references/worktrees.md`: starting and landing tasks, and the lanes. The lanes are shared by the whole fleet.
- `<skills>/foundry/references/skills.md`: which skills each kind of task gets.
- `<skills>/foundry/references/ground-rules.md`: what any agent may and may never do.

## A pass

1. **Scan.** Run `node <skills>/foundry/scripts/foundry.mjs` (add folder names to narrow it). It covers every app in `<apps>`, including those with no `docs/PIPELINE.md` yet. Done when you have every app's status, in-flight items, owner items and next items.

2. **Take in the owner's words and land finished work**: foundry steps 2 and 3, for every app the owner mentioned or that has a task in flight. Done when no approval, change or bug from the owner is unrecorded and no `[~]` item is stale.

3. **Pick the apps.** When the owner named the work, that is the pass. Otherwise rank the apps with unblocked work and take from the top:
   1. Live and submitted apps: crashes, bad reviews, open `bug` issues.
   2. Apps nearest a store, latest stage first (including *S2 / A*'s `expo-refactor` pass before the first build).
   3. Prototypes nobody has seen running: a `device-tester` walk comes before any more code or store work on them.
   4. Maintenance refactors (`expo-refactor`) on live apps behind the latest Expo SDK, and research for new ideas.

   Done when you have a list of at most **four** pieces of work that fit foundry's lanes, each naming its app.

4. **Run foundry steps 1, 4 and 5** for each picked app: the per-app scan, cutting its items into tasks, and starting the crew, with every agent across the apps started in one message. An item too small to cut (one fix crossing screen, logic and config) goes to an `app-builder` as a single task. Done when every picked piece is running or you have said why it could not start.

5. **Close the pass**: foundry step 6 for each app touched, including its check that no emulator, simulator, Metro or build daemon is left running. Then report as foundry does, grouped by app.

When agents finish later in the session, run steps 2, 4 and 5 again for their apps: a finished piece usually unblocks the next one.
