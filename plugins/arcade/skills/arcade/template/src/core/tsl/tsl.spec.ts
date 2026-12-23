import { expect, test } from '@playwright/test';

const SHOTS = `${process.env.HOME}/code/threejs/.results/__GAME__/shots/tsl`;

// Every core/tsl helper compiles and draws on both backends, a RenderPipeline drives
// the frame through setRenderOverride, and leaving clears the override, the scene and
// every GPU resource the harness made.
for (const [label, query, backend] of [
  ['WebGPU', '', 'webgpu'],
  ['WebGL 2 fallback', '?webgl', 'webgl2'],
] as const) {
  test(`TslHarness compiles every helper on ${label}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
    });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

    await page.goto(`/${query}`);
    // A settled baseline: the renderer allocates its own targets over the first frames.
    await page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 2);
    const before = await page.evaluate(() => {
      window.__game!.setState('Empty');
      return window.__game!.step(1).renderer;
    });
    const opened = await page.evaluate(() => {
      const game = window.__game!;
      game.setState('TslHarness');
      game.setPausedForScreenshot(true);
      return game.step(30);
    });
    expect(opened.backend).toBe(backend);
    expect(opened.renderOverride).toBe(true);
    const state = opened.state as { swatches: { swatches: string[] }; pipeline: { frames: number } };
    expect(state.swatches.swatches).toHaveLength(9);
    // setState renders once, step(30) once more: the override drew both frames.
    expect(state.pipeline.frames).toBe(2);
    // Floor and nine swatches through the scene pass, plus the pipeline's output quad.
    expect(opened.renderer.calls).toBeGreaterThanOrEqual(11);
    await page.screenshot({ path: `${SHOTS}/spec-tsl-harness-${backend}-${test.info().project.name}.png` });

    const left = await page.evaluate(() => {
      window.__game!.setState('Empty');
      return window.__game!.step(1);
    });
    expect(left.renderOverride).toBe(false);
    expect(left.renderer.calls).toBeLessThanOrEqual(1);
    // Node materials, geometries and the pipeline's render targets were all released.
    expect(left.renderer.geometries).toBe(before.geometries);
    expect(left.renderer.textures).toBe(before.textures);
    expect(errors).toEqual([]);
  });
}
