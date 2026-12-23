# __GAME__

A three.js browser game (TypeScript, Vite), built by agents under the `/arcade` conductor. It ships to the web and must play well in a phone browser. The task board is `docs/BOARD.md`; the design is `docs/DESIGN.md`.

## Where things live

| Path | Holds | Who changes it |
|---|---|---|
| `src/core/` | The loop, input layer, seeded RNG, signals, `messages.ts`, the `Game` and its test hooks, shared TSL helpers in `src/core/tsl/` | A `core` task only, landed before the features that use it |
| `src/features/<Feature>/` | One vertical feature: logic, its three.js objects, its tests | The task that owns that feature |
| `src/scenes/<Scene>/` | One scene, level or UI screen. It composes features | The `level-builder` task that owns that scene; one writer at a time |
| `public/assets/<Set>/` | Art and audio the game loads, with a `LICENSE.md` for anything not made here | A `prop-maker` task |
| `art-source/<Set>/` | The scripts and `.blend` files that made the set | The same `prop-maker` task |
| `tests/` | Game-wide browser tests | The conductor |
| `package.json`, lockfile, `game.config.ts`, `budgets.json`, `vite.config.ts`, `playwright.config.ts`, `tsconfig.json`, `index.html`, `scripts/` | Project-wide settings and tools | The conductor's settings lane only |

## A feature

`src/features/<Feature>/index.ts` exports `create<Feature>(ctx: GameContext, options?): Feature` (types in `src/core/game.ts`).

- Rules and numbers live in plain TypeScript files with no three.js or DOM in them, written test-first with `*.test.ts` beside them (Vitest, runs in Node). The `create` function is the thin part that turns that state into objects.
- `update(dt)` always receives `1/60`. Read input as intents: `ctx.input.move`, `ctx.input.pressed('primary')`.
- Randomness comes from `ctx.rng`. A seed then reproduces a run, which is what makes captures and scripted play repeatable. `npm run lint` rejects `Math.random()` outside core.
- `dispose()` removes everything the feature added: scene objects, HUD elements, listeners, signal subscriptions, and `.dispose()` on its geometries, materials and textures. The game warns in the console when a scene leaves anything behind, and the boot test fails on console warnings.
- `snapshot()` returns plain data (position, score, alive). Tests assert on it and it appears in `window.__game.snapshot().state.<name>`.
- Allocate in `create`, reuse in `update`: no `new THREE.Vector3()` per frame.
- Tunable numbers sit in one exported `tuning` object at the top of the feature's logic file.
- `harness.ts` default-exports a `GameScene` named `<Feature>Harness`: the feature alone on a plain ground with a light, and stand-ins for what it listens to. It loads in dev only, and is how the feature is captured before a real scene places it. A harness state reaches its moment by running the real logic forward: call the feature's `update(1 / 60)` in a loop inside the state's setup.
- `Feature.update` is optional. A feature type that a harness or scene calls directly extends `Feature` and declares `update(dt: number): void` as required.

## A scene

`src/scenes/<Scene>/index.ts` default-exports a `GameScene`. `main.ts` discovers the folder; there is no list to edit. `enter(ctx)` builds the features and returns them by name. Switch scenes with `ctx.goto('<Scene>')`.

- A scene imports features through their `index.ts` only, and wires them together by passing options or through messages.
- `states` names the setups a capture can jump to (`game-over`, `level-3-boss`). Give every state the design calls out a real setup function; a capture of a state is only as true as its setup.
- Each scene starts with a fresh camera at (0, 5, 10) that suits no game. On enter and on every `Resized` message, put the camera back on its view direction (`camera.position.set(…)`) and then call `frameSphere` from `src/core/camera.ts`, which slides it along that line until the play area fits in portrait and in landscape.
- What the scene itself adds (ground, lights, background) goes in a small feature local to the scene folder (`stage.ts`), registered with the others, so its `dispose()` runs with theirs.
- A state setup leaves every input intent at zero when it returns: a frame or two of real time can run between the setup and a capture.
- UI is DOM inside `ctx.hud`. The HUD ignores pointers, so interactive elements set `pointer-events: auto`. Respect the safe-area padding the HUD already has; touch targets are at least 48 CSS px.

## Renderer and shaders (WebGPU first)

`ctx.renderer` is a `WebGPURenderer`, initialised before any scene enters. It runs on WebGPU, or on its own WebGL 2 backend where the browser has none; `?webgl` in the URL forces that backend for comparing and debugging. `window.__game.snapshot().backend` says which one ran (`'webgpu' | 'webgl2'`), and `npm run inspect` prints it on every line.

- **Imports.** `import * as THREE from 'three'` is the WebGPU build (`three/webgpu`, aliased in `vite.config.ts` and `tsconfig.json`), so node materials and `RenderPipeline` are on `THREE`. TSL functions come from `three/tsl`; addons from `three/addons/...`, WebGPU post effects from `three/addons/tsl/display/...`. One three.js reaches the bundle; keep it so.
- **Materials.** Built-in materials (`MeshStandardMaterial`...) work unchanged. A custom material is a TSL node material (`MeshStandardNodeMaterial` with `colorNode`, `roughnessNode`, `positionNode`, `emissiveNode`...). Post-processing is a TSL `RenderPipeline`. `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile` and `EffectComposer` are WebGL-only and do not run here. Port GLSL through the threejsresources MCP's GLSL-to-TSL converter.
- **Shared helpers** live in `src/core/tsl/` (import from `src/core/tsl/index.ts`): `noise2`, `noise3`, `fbm2`, `fbm3` (MaterialX Perlin, in [0, 1]), `cellHash`, `cellular2`, `cellular3` (Voronoi F1/F2), `cellEdge2`, `cellEdge3` (0 on cell borders: cracks), `triplanar`, `triplanarWeights`, and `gameTime`. Each doc comment gives the range and cost. Check a new helper the way `TslHarness` does (`src/core/tsl/harness.ts`, dev only, `setState('TslHarness')`): its spec draws it on both backends.
- **Time.** Animate with `gameTime` (seconds since the scene was entered, advanced by the fixed step, paused and stepped with the loop), so captures repeat. TSL's own `time` follows the wall clock. `ctx.reducedMotion` leaves `gameTime` running; a material that should hold still checks the flag.
- **Taking over the frame.** `ctx.setRenderOverride((camera) => { scenePass.camera = camera; pipeline.render(); })` makes the game call yours instead of `renderer.render(scene, camera)`. `camera` is this frame's `ctx.camera` (a scene may replace it), and `Resized` fires after renderer and camera are resized. The game clears the override when the scene is left; one owner at a time (a second one warns). `dispose()` still calls `pipeline.dispose()` and `scenePass.dispose()`. `snapshot().renderOverride` shows whether one is active.
- **Counters.** `snapshot().renderer.calls`/`triangles` are this frame's draws across all passes. Without an override they include the renderer's output pass (1 call, 1 triangle: the sRGB conversion from its framebuffer target), so an empty scene reports 1. `geometries`/`textures` are live GPU resources and start at 1 and 3 in an empty scene; read a baseline only after the first few frames.

Gotchas:
- `pass(scene, camera)` renders without MSAA; pass `{ samples: 4 }` to keep the edges `antialias: true` gives.
- A `RenderPipeline` applies `renderer.toneMapping` and `outputColorSpace` at its end (`outputColorTransform`). The renderer is at `NoToneMapping` and sRGB, which is what the graybox was tuned under; ACES or AgX visibly changes it, so a look task turns one on deliberately and retunes.
- Changing a node slot (`material.colorNode = ...`) after first use needs `material.needsUpdate = true`; changing a `uniform()`'s `.value` needs nothing. Build uniforms once in `create` and update `.value` in `update`.
- A material compiles on its first draw, which hitches. Compile ahead with `await ctx.renderer.compileAsync(ctx.scene, ctx.camera)` when a scene builds many new materials at once.
- `material.dispose()` releases a node material's GPU pipeline; shared TSL nodes (like `gameTime`) need no disposal.
- `camera.setViewOffset` and `InstancedMesh` work as on WebGL. Per-instance variation in TSL reads `instanceIndex` (e.g. `cellHash(float(instanceIndex))`).
- Unit tests (Vitest, Node) may import `three` and `three/tsl` and build node graphs; nothing compiles without a GPU, so prove compilation in a browser spec on both backends (`/` and `/?webgl`).

## Rules that keep parallel work mergeable

- Change only the paths under `owns:` for your task. A change you need elsewhere goes in your report as a follow-up.
- Features talk through `src/core/messages.ts`: one feature raises a signal, others subscribe. A feature imports its own folder, `src/core` and packages. `npm run lint` checks this.
- A new dependency is a settings-lane request in your report. Work against a local stand-in until it lands.
- Binary assets are LFS-tracked by `.gitattributes`; commit them normally.

## Commands

`npm run check` (typecheck, boundaries, unit tests) · `npm run e2e` (browser tests on desktop and phone viewports, both on WebGPU; `tests/boot.spec.ts` also boots `?webgl`) · `npm run build` · `npm run inspect` (canvas capture and metrics) · `npm run measure` (budgets). The dev server's port comes from `.port` in a task worktree and is 5173 on `main`; the preview server is that port plus 1000. The proof ladder and how to use each command: `<arcade>/references/proof.md`.

## Budgets

p95 frame time 18 ms on the owner's phone, initial download under 5 MB gzipped, interactive within 3 s on throttled 4G, no console errors, nothing left behind by a restart. The numbers are in `budgets.json`; how they are measured is in `<arcade>/references/budgets.md`.
