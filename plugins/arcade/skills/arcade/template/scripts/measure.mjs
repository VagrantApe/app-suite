#!/usr/bin/env node
// Measures the game against budgets.json. Run it against a production preview:
//
//   npm run build && npm run preview &        (preview port = dev port + 1000)
//   npm run measure -- --url http://127.0.0.1:6173/?hooks [--state <name>] [--seconds 60]
//
// Without --cdp it measures in headless Chromium with a phone viewport and a
// 4x CPU slowdown: a rehearsal, reported as "emulated". The gate number comes
// from the real phone:
//
//   adb reverse tcp:6173 tcp:6173
//   adb forward tcp:9222 localabstract:chrome_devtools_remote
//   npm run measure -- --url http://127.0.0.1:6173/?hooks --cdp http://127.0.0.1:9222
//
// --play <file.mjs> default-exports async (page) => {...} that plays for the
// measured window; without it the script circles the move intent.
// Exit code 0 when every budget passes, 1 when one fails, 2 on a usage error.
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium, devices } from '@playwright/test';

const args = { url: '', cdp: '', state: '', seconds: 60, play: '', out: '', restarts: 3 };
for (let i = 2; i < process.argv.length; i++) {
  const key = process.argv[i].replace(/^--/, '');
  if (!(key in args)) { console.error(`unknown option ${process.argv[i]}`); process.exit(2); }
  const value = process.argv[++i];
  args[key] = typeof args[key] === 'number' ? Number(value) : value;
}
if (!args.url) { console.error('--url is required, e.g. http://127.0.0.1:6173/?hooks'); process.exit(2); }

const budgets = JSON.parse(readFileSync('budgets.json', 'utf8'));
const results = [];
/** The renderer backend the measured page ran on ('webgpu' or 'webgl2'), from the game's snapshot. */
let backend;
const record = (name, value, unit, budget, note = '') => {
  const pass = budget === null ? null : value <= budget;
  results.push({ name, value: Math.round(value * 100) / 100, unit, budget, pass, note });
};

// --- download size, from dist/ ---
const gz = (path) => gzipSync(readFileSync(path)).length;
if (existsSync('dist/index.html')) {
  const html = readFileSync('dist/index.html', 'utf8');
  const initial = new Set(['dist/index.html']);
  for (const m of html.matchAll(/(?:src|href)="\.?\/?([^"]+\.(?:js|css))"/g)) initial.add(join('dist', m[1]));
  // Static imports of the entry chunks load before the first frame too.
  for (const file of [...initial].filter((f) => f.endsWith('.js'))) {
    for (const m of readFileSync(file, 'utf8').matchAll(/from\s*"\.\/([^"]+\.js)"/g)) initial.add(join(dirname(file), m[1]));
  }
  let total = 0;
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (!name.endsWith('.map')) total += statSync(path).size;
    }
  };
  walk('dist');
  record('initial download (html+js+css, gzip)', [...initial].filter(existsSync).reduce((n, f) => n + gz(f), 0) / 1024, 'KB', budgets.initialKb);
  record('whole build on disk', total / 1024, 'KB', null, 'assets a scene loads later count here');
} else {
  record('initial download', NaN, 'KB', budgets.initialKb, 'dist/ missing: run npm run build');
}

// --- browser ---
const real = Boolean(args.cdp);
const browser = real ? await chromium.connectOverCDP(args.cdp) : await chromium.launch({ channel: 'chromium' });
const context = real ? browser.contexts()[0] : await browser.newContext({ ...devices['Pixel 7'] });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(e.message));
const cdp = await context.newCDPSession(page);
const ready = () => page.waitForFunction(() => (window.__THREE_GAME_DIAGNOSTICS__?.frame ?? 0) > 2, null, { timeout: 60_000 });

try {
  // Time to interactive on throttled 4G (9 Mbit/s down, 170 ms latency), cold cache.
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 170, downloadThroughput: (9e6 / 8) * 0.9, uploadThroughput: (1.5e6 / 8) * 0.9 });
  if (!real) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const t0 = Date.now();
  await page.goto(args.url, { waitUntil: 'commit' });
  await ready();
  record('interactive on throttled 4G', Date.now() - t0, 'ms', budgets.interactiveMs, real ? '' : 'emulated');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  const hasHooks = await page.evaluate(() => Boolean(window.__game));
  if (!hasHooks) throw new Error('window.__game is missing: open the build with ?hooks in the URL');
  backend = await page.evaluate(() => window.__game.snapshot().backend ?? 'unknown');
  const setState = (name) => page.evaluate((n) => window.__game.setState(n), name);
  const startScene = await page.evaluate(() => window.__game.snapshot().scene);
  if (args.state) await setState(args.state);

  // Frame time over the play window.
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (now) => { window.__frames.push(now - last); last = now; window.__raf = requestAnimationFrame(tick); };
    window.__raf = requestAnimationFrame(tick);
  });
  if (args.play) {
    const play = (await import(pathToFileURL(resolve(args.play)).href)).default;
    await Promise.race([play(page), page.waitForTimeout(args.seconds * 1000)]);
  } else {
    const until = Date.now() + args.seconds * 1000;
    for (let i = 0; Date.now() < until; i++) {
      await page.evaluate((a) => window.__game.setMove(Math.cos(a), Math.sin(a)), i * 0.7);
      if (i % 4 === 0) await page.evaluate(() => { window.__game.press('primary'); window.__game.release('primary'); });
      await page.waitForTimeout(500);
    }
    await page.evaluate(() => window.__game.setMove(0, 0));
  }
  const frames = await page.evaluate(() => { cancelAnimationFrame(window.__raf); return window.__frames.slice(5); });
  const sorted = [...frames].sort((a, b) => a - b);
  const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? NaN;
  record('frame time p95', at(0.95), 'ms', budgets.frameP95Ms, real ? `${frames.length} frames on the device` : `emulated, ${frames.length} frames`);
  record('frame time median', at(0.5), 'ms', null);
  record('frame time worst', at(1), 'ms', null);
  const diag = await page.evaluate(() => window.__game.snapshot());
  record('draw calls', diag.renderer.calls, '', null);
  record('triangles', diag.renderer.triangles, '', null);

  // Memory across restarts: what a restart leaves behind, it leaves every time.
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
  };
  const target = args.state || startScene;
  await setState(target);
  await page.waitForTimeout(500);
  const before = { heap: await heap(), ...(await page.evaluate(() => window.__game.snapshot().renderer)) };
  for (let i = 0; i < args.restarts; i++) {
    await setState(target);
    await page.waitForTimeout(500);
  }
  const after = { heap: await heap(), ...(await page.evaluate(() => window.__game.snapshot().renderer)) };
  record(`JS heap growth over ${args.restarts} restarts`, ((after.heap - before.heap) / before.heap) * 100, '%', budgets.heapGrowthPct);
  record('GPU geometries left by restarts', after.geometries - before.geometries, '', 0);
  record('GPU textures left by restarts', after.textures - before.textures, '', 0);
  record('console errors and warnings', errors.length, '', 0, errors.slice(0, 3).join(' | '));
} finally {
  await page.close();
  if (!real) await browser.close();
  else await browser.close().catch(() => {}); // detaches; the phone's Chrome stays open
}

const failed = results.filter((r) => r.pass === false);
console.log(`\n${real ? 'DEVICE' : 'EMULATED (rehearsal only; the gate number needs --cdp)'}  ${args.url}  backend=${backend}`);
for (const r of results) {
  const verdict = r.pass === null ? '    ' : r.pass ? 'PASS' : 'FAIL';
  console.log(`${verdict}  ${r.name}: ${r.value}${r.unit ? ` ${r.unit}` : ''}${r.budget !== null ? ` (budget ${r.budget})` : ''}${r.note ? `  [${r.note}]` : ''}`);
}
if (args.out) {
  mkdirSync(dirname(resolve(args.out)), { recursive: true });
  writeFileSync(args.out, JSON.stringify({ device: real, url: args.url, backend, at: new Date().toISOString(), results }, null, 2));
  console.log(`\nwritten: ${resolve(args.out)}`);
}
process.exit(failed.length ? 1 : 0);
