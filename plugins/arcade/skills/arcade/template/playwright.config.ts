import { defineConfig, devices } from '@playwright/test';
import { port } from './vite.config';

const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: '.',
  testMatch: ['tests/**/*.spec.ts', 'src/**/*.spec.ts'],
  outputDir: 'test-results',
  // One worker: parallel headless GPU contexts fight for the GPU and game
  // time drifts from wall time.
  workers: 1,
  timeout: 30_000,
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: { command: 'npm run dev', url: baseURL, reuseExistingServer: true, timeout: 30_000 },
  projects: [
    {
      // channel 'chromium' is the full browser in new headless mode, on the real
      // GPU: on an Apple-silicon Mac it gets a WebGPU adapter (Metal) with no extra flags, and
      // tests/boot.spec.ts asserts the game runs on it. The default headless shell
      // renders on the CPU and has no WebGPU. The phone project uses the same browser,
      // so it runs on WebGPU too.
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], channel: 'chromium', viewport: { width: 1280, height: 720 } },
    },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chromium' } },
  ],
});
