# Budgets

Measured on a production build from `main`, served by `npm run preview`, opened with `?hooks`. A budget is passed when the number was read on the owner's phone, not assumed and not emulated. The numbers live in the game's `budgets.json`; these are the house defaults, tuned per game in `docs/DESIGN.md`.

| Budget | Default | Key in `budgets.json` |
|---|---|---|
| Frame time, 95th percentile over a scripted 60 s of play | 18 ms (a steady 60 fps is 16.7; this allows under 5% late frames) | `frameP95Ms` |
| Initial download: `index.html` and the JS and CSS it loads, gzipped | 5120 KB | `initialKb` |
| Interactive (first rendered frames) on throttled 4G, cold cache | 3000 ms | `interactiveMs` |
| JS heap growth across three restarts of the same state | 10% | `heapGrowthPct` |
| GPU geometries and textures left behind by a restart | 0 | fixed |
| Console errors and warnings during the run | 0 | fixed |

House guides, reported but not gates: under 100 draw calls and 150k triangles in view on a phone; textures 1024 px for hero assets and 512 px for the rest; one shadow-casting light; `maxDpr` 2 in `game.config.ts`.

## How to measure

```
npm run build && (npm run preview & echo $! > /tmp/arcade-preview.pid)
npm run measure -- --url "http://127.0.0.1:6173/?hooks" --state <the busiest state> --out <games>/.results/<Game>/budgets-emulated.json
```

That is the rehearsal (rung 5): headless Chromium, phone viewport, CPU slowed 4×. It catches leaks, size and load time honestly, and frame time only roughly. For the gate (rung 7), with the phone attached and the forwards from `proof.md` in place, add `--cdp http://127.0.0.1:9222` and write `budgets-device.json`. The report line then starts `DEVICE`.

- `--play <file.mjs>` plays a real round for the measured window (`export default async (page) => {…}` using `window.__game`). Without it the script circles the move intent and taps primary. In a game where standing still loses, most of that window is then a game-over screen, so the frame time describes a still picture: write the play script as soon as the game can be lost, and always for A3.
- Measure the busiest state the game has, and say which one.
- Nothing else heavy runs on the Mac or the phone while a device measurement is taken.
- Read the exit code directly. Piped through `tail`, zsh keeps it in `${pipestatus[1]}`, not bash's `${PIPESTATUS[0]}`.
- `npm run measure` exits 1 when a budget fails; `scripts/measure.mjs --help` is its header comment.

## When a budget fails

Classify before changing anything, one change at a time, same scenario re-measured:
- Frame time: `<packs>/threejs-game-skills/skills/threejs-debug-profiler/SKILL.md` and `<packs>/threejs-skills/skills/threejs-performance/SKILL.md`.
- Download size: lazy-load a scene's heavy assets inside its `enter`, compress models and textures (`art.md`), check for a dependency that should not be in the bundle.
- Leaks: the feature whose `dispose()` is incomplete. The console warning names the scene.
