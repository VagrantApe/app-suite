# Stages

A game moves through these on its `docs/BOARD.md`. The conductor writes the tasks under each stage; the done criterion is what the stage as a whole must show. Three gates, each the owner's.

## G0 Concept
`docs/DESIGN.md`, one page, written by the conductor with the owner: core loop in one sentence, controls (one thumb, two thumbs, tilt), orientation, session length, camera, art direction a Blender or Baku script can deliver (low-poly, flat colour), the contents of the first playable, and the monetization intent (LevelPlay ads, Unity IAP) so the loop leaves room for it.

**GATE: concept.** The owner approves the page. Then the conductor creates the private repo (`gh repo create <github-owner>/<Game> --private --source . --push`).

## G1 Skeleton
- Orientation, bundle id and Android settings set in the settings lane.
- `Assets/Game/Scenes/Main.unity` with camera and light, registered as scene 0 in the build.
- Input wired through the Input System for touch.
- Core message structs for the first features.
- An Android build of the empty game installed on the device (rungs 5 and 6). This proves the build and device lanes before any feature depends on them.

Done when the empty game opens on the phone.

## G2 Core loop
Grey-box features, one task per vertical feature, built in parallel: primitives for art, no audio. Each feature has EditMode tests for its logic and a rung-4 capture. A scene task places the feature prefabs once they have landed.

Done when one full round of the loop (start, play, fail or win, restart) runs on the phone.

**GATE: playable.** The owner plays the build on their phone. Their changes become tasks in this stage and the gate stays open.

## G3 Content and feel
Art sets (`asset-maker`, `blender.md` or `baku.md`), audio, UI, levels, juice. Art tasks replace grey-box primitives inside the feature prefabs they are assigned, one prefab owner at a time.

Done when no grey-box primitive or placeholder is visible in a full walk of the game.

## G4 Mobile-ready
`game-reviewer` measures every gate in `mobile-gates.md` on the device; each failure becomes a task.

Done when every gate has a measured pass.

**GATE: mobile-ready.** The owner accepts the game as ready for monetization and store work.

## Later, outside this version
- Monetization. Skills to read by path: `<unity-skills>/levelplay-unity-integration/SKILL.md`, `<unity-skills>/implement-in-app-purchases/SKILL.md`. LevelPlay needs the Android or iOS build target active and brings native dependencies that fail only at build time, so it is a settings-lane task with a build behind it.
- iOS build and signing, store listings, release. For Google Play, everything the console asks for (icon, feature graphic, screenshots, one-time product images and their specs) is in `references/play-store.md`: have each file ready before telling the owner to fill in the screen that asks for it.
