import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// A task worktree gets its own port from a `.port` file (written by the
// conductor, git-ignored), so parallel dev servers never collide. main is 5173.
export const port = Number(
  process.env.PORT ?? (existsSync('.port') ? readFileSync('.port', 'utf8').trim() : 5173),
);

export default defineConfig({
  base: './', // relative URLs: the same build runs on Cloudflare Pages and itch.io
  resolve: {
    // One three.js: the bare `three` is the WebGPU build, as in three's own WebGPU
    // examples. Game code and addons that import 'three' then share one module with
    // 'three/webgpu' and 'three/tsl', and the WebGL-only build never loads.
    // Exact match only: 'three/tsl' and 'three/addons/*' resolve through the package exports.
    alias: [{ find: /^three$/, replacement: 'three/webgpu' }],
  },
  server: { host: '127.0.0.1', port, strictPort: true },
  preview: { host: '127.0.0.1', port: port + 1000, strictPort: true },
  build: { target: 'es2022', sourcemap: !process.env.RELEASE, chunkSizeWarningLimit: 900 },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
