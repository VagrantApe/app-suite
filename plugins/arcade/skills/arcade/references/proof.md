# The proof ladder

Each rung proves more and costs more. A task's `done when:` names the rung it must reach; report the highest rung you actually reached and what you saw there. Every command runs in your worktree `WT`. `SHOTS=<games>/.results/<Game>/shots`.

| Rung | Proves | Command | Pass |
|---|---|---|---|
| 1 Check | Types and layout | `npm run typecheck && npm run lint` | exit 0 |
| 2 Logic | Rules and numbers | `npm run test` | exit 0 |
| 3 Boot | It runs in a browser, console clean | `npm run e2e` | exit 0 on `desktop` and `phone` |
| 4 Seen | It looks and plays right | scripted play and a capture (below), and you opened the PNG | the frame shows the feature |
| 5 Rehearsed | The budgets, emulated | `npm run measure` on a preview (`budgets.md`) | every line PASS |
| 6 Device | It runs on the owner's phone | `browser-tester` | captures from the device |
| 7 Budget | It is fast enough on the phone | `arcade-reviewer`, `budgets.md` | every budget measured with `--cdp` |

`npm run check` is rungs 1 and 2 together. Rung 3 fails on any console error or warning, including the game's own "left objects behind" warning for an incomplete `dispose()`.

## The hooks (`window.__game`)

Present in dev, and in a build opened with `?hooks` in the URL. Types: `GameHooks` in `src/core/game.ts`.

| Call | Does |
|---|---|
| `seed(n)` | Reseeds `ctx.rng`. Call it before `setState` for a repeatable run |
| `setState(name)` | Opens a scene by name, or a named state a scene lists in `states`. Throws for an unknown name. `Empty` is always there: leave to it to prove a scene left nothing behind (the boot test's console check catches the warning). Other scenes come and go, so a spec names only its own scene and `Empty` |
| `setPausedForScreenshot(true)` | Stops updates; rendering continues |
| `step(n)` | Runs exactly `n` updates of 1/60 s and renders. Returns the diagnostics |
| `setMove(x, y)`, `press(a)`, `release(a)` | Input intents, the same ones touch and keys produce |
| `snapshot()` | Frame, scene, renderer counters, and every feature's `snapshot()` under `state.<feature>` |

## Scripted play (rung 4)

A Playwright spec beside the code it proves (`src/features/<Feature>/<feature>.spec.ts`, `src/scenes/<Scene>/<scene>.spec.ts`). Pause, drive intents, step an exact number of frames, assert on the snapshot. The same script gives the same result on every run:

```ts
import { expect, test } from '@playwright/test';

test('holding right moves the player right', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.__game));
  const x = await page.evaluate(() => {
    const game = window.__game!;
    game.seed(1);
    game.setState('PlayerHarness');
    game.setPausedForScreenshot(true);
    game.setMove(1, 0);
    return (game.step(60).state.player as { x: number }).x;
  });
  expect(x).toBeGreaterThan(1);
  await page.screenshot({ path: `${process.env.HOME}/code/threejs/.results/<Game>/shots/<id>-player-right-${test.info().project.name}.png` });
});
```

- A probe `console.log` inside a Vitest test is hidden by the default reporter: run `npx vitest run --reporter=verbose <file>`, or assert instead of printing.
- `step(60)` is one second. Pick a frame count that keeps the thing you measure away from a wall or a clamp.
- Each spec runs on both projects, `desktop` (1280×720) and `phone` (Pixel 7). A layout that only fits one is a defect.
- Test real input too where the feature owns it: `page.keyboard.down('KeyD')`, `page.touchscreen.tap(x, y)`, then `step`. Playwright's touchscreen cannot drag. A touch drag goes through CDP: `const cdp = await context.newCDPSession(page)`, then `cdp.send('Input.dispatchTouchEvent', { type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: [{ x, y }] })` (an empty `touchPoints` for `touchEnd`). Chrome turns these into the pointer events the input layer hears.
- Headless Chromium never hides a tab, and `Page.setWebLifecycleState` does not stop animation frames. To test a return from the background, add an init script that holds `requestAnimationFrame` callbacks in a queue, overrides `document.visibilityState` to `hidden`, and dispatches `visibilitychange` and `blur`; release the queue to come back. A real app switch is proven only on the device.
- A feature is seen before any scene places it through its **harness**: `src/features/<Feature>/harness.ts` default-exports a `GameScene` named `<Feature>Harness` that creates the feature on a plain ground with a light, plus stand-ins for whatever it listens to. `main.ts` loads harnesses in dev only; they never reach the build. `setState('<Feature>Harness')` opens it.

## Capture with metrics (rung 4)

With your dev server running (`(cd $WT && npm run dev > /dev/null 2>&1 &)`; a shell's working directory may reset between calls, so name the worktree every time). Stop it afterwards by its port, `kill $(lsof -t -i tcp:<port>)`: the pid `$!` gives you is the npm wrapper, and the server is its child.

```
npm run inspect -- --url http://127.0.0.1:<port> --state <name> --seed 42 --out $SHOTS/<id> [--mobile]
```

`--url` is required (the script's own default is another project's port). `--out` is a directory: the files inside are named `<desktop|mobile>-<state>.png` and `.json`, so one `--out` serves both viewports.

One line per capture: PASS or FAIL, `gpu=hardware`, pixel metrics, and the PNG and JSON paths. `gpu=software` means the numbers are meaningless: the browser fell back to CPU rendering. Open every PNG and look before you count it; a passing line proves the canvas is not blank, nothing more. Capture each state your `done when:` names, with and without `--mobile`. The inspector's `--mobile` is an iPhone 13 viewport (390 px wide) and the Playwright `phone` project is a Pixel 7 (412 px): two phone widths, both worth passing.

## Put it on the owner's phone (rung 6 and the fun gate)

The phone is on USB with debugging on. Read the `android-device-testing` skill before the first `adb` call (`~/Library/Android/sdk/platform-tools/adb`). A phone the owner is using is theirs: leave their tabs, apps and data as you found them.

```
npm run build && (npm run preview & echo $! > /tmp/arcade-preview.pid)     # from main; port 6173
adb reverse tcp:6173 tcp:6173
adb shell am start -a android.intent.action.VIEW -d "http://127.0.0.1:6173/?hooks" com.android.chrome
adb forward tcp:9222 localabstract:chrome_devtools_remote                  # to drive and capture it
```

Then drive it from a Node script in `<games>/.results/<Game>/device/`, run with the game folder as the working directory. A script outside the repo cannot `import '@playwright/test'` (Node resolves from the script's own folder), so load it through the game: `const { chromium, devices } = createRequire(join(process.cwd(), 'package.json'))('@playwright/test')`. With Playwright: `const browser = await chromium.connectOverCDP('http://127.0.0.1:9222')`, find the page whose URL is the game's, and use `page.evaluate` on `window.__game`, `page.touchscreen.tap`, and `page.screenshot`. `adb exec-out screencap -p > shot.png` captures what the glass shows, browser chrome included.

- With no phone attached (`adb devices` lists none), run the same walk in the `phone` Playwright project and say "emulated, no device" in the report. Emulation proves layout and touch wiring. It proves nothing about speed, heat or the real browser's quirks.
- For the owner to play at the fun gate without a cable: `npx vite preview --host 0.0.0.0 --port 6173` and the address `http://<this computer's LAN IP>:6173` on the same Wi-Fi. The conductor leaves that one server running, names its pid in the report, and stops it on the next pass.
- When done: kill the preview pid, `adb reverse --remove-all`, `adb forward --remove-all`.

The device steps above were written from the tools' documentation and had not been run end to end when this was written. The first `browser-tester` to run them reports what needed changing, and the conductor corrects this section.
