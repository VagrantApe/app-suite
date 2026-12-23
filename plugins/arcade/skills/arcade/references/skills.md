# The packs' three.js skills, by task

Three community skill packs are cloned at pinned commits under `<packs>/` (`<games>/.packs`) by `<arcade>/scripts/fetch-packs.sh`, once the owner has agreed (SKILL.md, *The packs*). They are out of the skill listing on purpose: an agent reads one only when its brief names the path. Copy the full paths for the task's row into the brief.

`G=<packs>/threejs-game-skills/skills` · `R=<packs>/threejs-skills/skills` · `W=<packs>/webgpu-claude-skill/skills/webgpu-threejs-tsl`

| Task | Read | On need |
|---|---|---|
| Feature: movement, camera, collision, scoring, game feel | `$G/threejs-gameplay-systems/SKILL.md` | its `references/game-feel.md`, `genre-design.md`; `$R/threejs-interaction/SKILL.md` for picking and raycasts |
| Feature with physics | `$G/threejs-gameplay-systems/references/physics-engine-selection.md` | |
| Feature with animation | `$R/threejs-animation/SKILL.md` | `$R/threejs-loaders/SKILL.md` |
| `core` task | `$R/threejs-fundamentals/SKILL.md` | |
| Scene or level | `$G/threejs-gameplay-systems/references/genre-design.md`, `$R/threejs-lighting/SKILL.md` | `$R/threejs-fundamentals/SKILL.md` |
| HUD, menu, touch UI | `$G/threejs-game-ui-designer/SKILL.md` and its `references/ui-patterns.md` | |
| Art set: models | `$R/threejs-asset-pipeline/SKILL.md`, `$R/threejs-loaders/SKILL.md` | `$R/threejs-geometry/SKILL.md`, `$G/threejs-aaa-graphics-builder/references/technical-art.md` |
| Art set: materials and textures | `$R/threejs-materials/SKILL.md`, `$R/threejs-textures/SKILL.md` | `$G/threejs-aaa-graphics-builder/references/authoring-recipes.md` |
| Graphics pass (A2): lighting, shadows, post | `$G/threejs-aaa-graphics-builder/SKILL.md`, `$R/threejs-lighting/SKILL.md` | `$R/threejs-postprocessing/SKILL.md`, `$R/threejs-shaders/SKILL.md` |
| VFX | `$G/threejs-aaa-vfx-builder/SKILL.md` | its `references/`, `$R/threejs-shaders/SKILL.md` |
| Testing (`browser-tester`) | `$G/threejs-qa-release/SKILL.md` | its `references/playtest-bot.md`, `visual-test-harness.md` |
| A defect, or a failed budget | `$G/threejs-debug-profiler/SKILL.md` and its `references/debug-playbook.md` | `$R/threejs-performance/SKILL.md` |
| Review (`arcade-reviewer`) | `$R/threejs-performance/SKILL.md`, `$G/threejs-qa-release/references/release-checks.md` | |
| Any graphics task (materials, VFX, lighting, post): games are WebGPU first | `$W/SKILL.md`, and the threejsresources MCP guides below | `$W/docs/`, `$W/REFERENCE.md` |

## What the packs assume that arcade does differently

Say this in the brief whenever a pack skill is named; the ground rules repeat it.

- **Layout.** `threejs-gameplay-systems` scaffolds its own project (`create_threejs_game.py`) with `core/game/entities/systems`. Arcade games already exist, laid out as `src/core`, `src/features/<Feature>`, `src/scenes/<Scene>`. Take the technique, keep the layout.
- **Lead.** The game-skills pack speaks of a "lead" and a `threejs-game-director`. The conductor is the lead; `threejs-game-director` is not used.
- **Evidence.** Arcade's rungs are in `proof.md`. The pack's canvas inspector is the same script as `npm run inspect`, and arcade games implement its hooks (`window.__THREE_GAME_TEST_HOOKS__` is `window.__game`). Its `evidence.json` manifest and `check_evidence.py` are not used.
- **Paid generation.** `threejs-3d-generator`, `threejs-image-generator` and `threejs-audio-generator` call paid APIs. They stay unread unless the owner has supplied keys for this game.
- **Renderer.** The packs show WebGL and WebGPU side by side. Arcade games are WebGPU first (`WebGPURenderer`, TSL node materials, a TSL `RenderPipeline`): take the WebGPU/TSL side. Where a pack shows only GLSL (`ShaderMaterial`, `onBeforeCompile`, `EffectComposer`), use it for the idea and write it in TSL.
- **Versions.** The packs target three r184 to r186 (`webgpu-claude-skill` r183, last updated April 2026 and unlicensed). The installed three wins where they differ; `https://threejs.org/docs/llms.txt` is the tiebreak.
- `$R/threejs-react-three-fiber` is not used: arcade games have no React.

## The three.js guides server (threejsresources)

The plugin connects a public MCP server of three.js guides, `https://threejsresources.com/api/mcp`, and shader techniques are sourced from it. It is someone else's service: when its tools are not there or do not answer, carry on with the WebGPU pack alone and say so in the report.

Its tools are deferred, and their full names depend on how the server was added, so find them with ToolSearch (`+threejsresources guides`): `threejs_search_guides`, `threejs_get_guide`, `threejs_get_code_snippet` and `threejs_convert_glsl_to_tsl`. Name the guide paths in the brief and ask the report to cite the ones used. GLSL found elsewhere goes through `threejs_convert_glsl_to_tsl`, not a hand port. Free code it points to (CC0, MIT) may be downloaded and adapted, with the licence recorded; nothing is loaded from a CDN at runtime.

| Need | Guide path |
|---|---|
| Renderer, imports, init, fallback | `/webgpu/migration`, `/webgpu/three-js`, `/migrate/webgl-to-webgpu`, `/guides/addons-imports-cdn` |
| TSL materials and snippets | `/webgpu/tsl-examples`, `/guides/procedural-textures`, `/guides/fresnel-glass-shader`, `/guides/materials` |
| Post-processing | `/webgpu/post-processing`, `/guides/post-processing` |
| Particles, GPU compute | `/guides/particles`, `/webgpu/compute-shaders`, `/guides/snow-and-aurora-shaders` |
| Fog, sky, atmosphere | `/guides/fog-atmosphere`, `/guides/sky-and-clouds` |

Search for anything else with `threejs_search_guides`; the paths above were live on 2026-12-21.

## Pins

`<arcade>/packs.lock.json` holds each pack's repository and commit; `fetch-packs.sh --check` says whether the clones match it.

| Pack | Commit | Dated |
|---|---|---|
| `majidmanzarpour/threejs-game-skills` (MIT) | `def2d5b` | 2026-12-10 |
| `cloudai-x/threejs-skills` (MIT) | `0e18186` | 2026-10-19 |
| `dgreenheck/webgpu-claude-skill` (no licence file; read as a reference only) | `af2319b` | 2026-04-10 |

Moving a pin is a change to the plugin, made in a checkout of its repository: read `git -C <pack> diff <old>..<new>` for changed instructions and scripts, update `packs.lock.json` and this table, and check that `scripts/inspect-webgpu.patch` still applies (`new-game.sh` copies the canvas inspector from the game-skills pack into each new game and patches it). An inspector change reaches existing games only as a settings-lane task.
