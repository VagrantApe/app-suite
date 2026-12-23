import { expect, test, type Page } from '@playwright/test';

/** Collects console errors and warnings, page errors and failed requests: the boot tests want none. */
function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
  return errors;
}

/** Boots `path`, checks the loop and step(), and returns the backend the renderer picked. */
async function bootClean(page: Page, path: string): Promise<string> {
  const errors = watchConsole(page);
  await page.goto(path);
  await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 2);

  const first = await page.evaluate(() => {
    const game = window.__game!;
    game.setPausedForScreenshot(true);
    return game.snapshot();
  });
  expect(first.canvas.width).toBeGreaterThan(0);
  expect(first.renderer.calls).toBeGreaterThan(0);

  // Paused, step() advances the simulation by exactly the frames asked for.
  const after = await page.evaluate(() => window.__game!.step(30));
  expect(after.elapsed - first.elapsed).toBeCloseTo(0.5, 5);
  // Draw calls are per frame, not a running total.
  expect(after.renderer.calls).toBe(first.renderer.calls);

  // Leaving to Empty proves the start scene cleaned up (a leak warns, caught below).
  await page.evaluate(() => window.__game!.setState('Empty'));
  const empty = await page.evaluate(() => window.__game!.step(1));
  // The one draw left is the renderer's output pass (sRGB conversion to the canvas).
  expect(empty.renderer.calls).toBeLessThanOrEqual(1);
  expect(empty.renderOverride).toBe(false);

  expect(errors).toEqual([]);
  return first.backend;
}

// Rung 3: the game boots in a browser with a clean console and a live loop.
// Headless Chromium (channel 'chromium') gets a real WebGPU adapter on an Apple-silicon Mac (Metal),
// on both the desktop and the phone project: the game must run on WebGPU there.
test('boots clean and ticks on WebGPU', async ({ page }) => {
  expect(await bootClean(page, '/')).toBe('webgpu');
});

// ?webgl forces the renderer's WebGL 2 backend: the path a browser without WebGPU takes.
test('boots clean and ticks on the WebGL 2 fallback (?webgl)', async ({ page }) => {
  expect(await bootClean(page, '/?webgl')).toBe('webgl2');
});
