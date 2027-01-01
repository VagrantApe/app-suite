# Stages

A game moves through these on its `docs/BOARD.md`. The conductor writes the tasks under each stage; the done criterion is what the stage as a whole must show. Three gates, each the owner's.

## A0 Concept
`docs/DESIGN.md`, one page, written by the conductor with the owner:
- the core loop in one sentence: `Player does [verb] to reach [objective] while [pressure] creates risk; success gives [reward], failure costs [retry].`
- controls as intents on the shared input layer (move, primary, secondary), for one thumb and for a keyboard
- orientation: portrait, landscape or both. Fixed here; every scene and capture follows it
- session length, camera, and how the player loses and restarts
- art direction that code, CC0 packs and a Blender or Baku script can deliver (low-poly, flat colour)
- the contents of the graybox
- renderer: WebGPU first. `WebGPURenderer` from `three/webgpu`, which falls back to its WebGL 2 backend where WebGPU is missing; custom materials are TSL node materials and post-processing is a TSL `RenderPipeline`. Every graphics brief gets the WebGPU skill in `skills.md` and the threejsresources MCP guides. A design names plain `WebGLRenderer` only with a reason (a target device the fallback cannot serve)
- physics: none, hand-written collision, or Rapier, with the reason
- any budget in `budgets.json` the design changes, with the reason

**GATE: concept.** The owner approves the page. Then the conductor creates the private repo (`gh repo create <github-owner>/<Game> --private --source . --push`).

## A1 Graybox
- A `core` task first: the messages and shared types the first features agree on.
- One task per vertical feature, built in parallel: primitives for art, no audio. Each has unit tests for its logic and a rung-4 capture.
- A scene task composes the features once they have landed, with a named state for each moment the design calls out (start, mid-run, fail, win).
- Settings lane, as needed: the physics package, `startScene` in `game.config.ts`.
- `browser-tester` plays one full round on both viewports and on the phone (rung 6).

Done when one full round of the loop (start, play, fail or win, restart) runs on the phone with touch and on a desktop with keys.

**GATE: fun.** The owner plays it on their phone at the address in `proof.md`, *Put it on the owner's phone*. Their changes become tasks in this stage and the gate stays open.

## A2 Content
Art sets (`prop-maker`, `art.md`), audio, HUD and menus, levels, game feel. An art task replaces graybox primitives only inside the feature it is assigned, one writer per feature at a time.

Done when no graybox primitive or placeholder is visible in a full walk of the game, on both viewports.

## A3 Polish
`arcade-reviewer` measures every budget in `budgets.md` on the phone; each failure becomes a task. `browser-tester` walks every scene and state.

Done when every budget has a measured pass on the device, and the walk reports no defect above cosmetic.

## A4 Ship
Every game ships to its folder in the Cloudflare Pages project, and to `https://<play-domain>/<slug>/` when there is a custom domain (`deploy.md`). Settings lane: the release pass (title, icons, meta tags, debug gated), then a preview deploy.

Done when the preview address plays a full round on the owner's phone and in a desktop browser at full window size.

**GATE: ship.** The owner approves the preview address. Only then does the conductor copy the build into the hub and deploy to production. iPhone Safari is an `@owner` check here: no agent can drive it.

## Later, outside this version
- A store wrap (Capacitor), ads, analytics, accounts, leaderboards. Each needs the owner first (`ground-rules.md`).
- itch.io as a second target: `deploy.md`, *itch.io*.
