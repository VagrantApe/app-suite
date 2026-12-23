import './core/base.css';
import { config } from '../game.config';
import { Game, type GameScene } from './core/game';

// Every src/scenes/<Scene>/index.ts is picked up here; no shared list to edit.
const modules = import.meta.glob<{ default: GameScene }>('./scenes/*/index.ts', { eager: true });
const scenes = Object.values(modules).map((m) => m.default);

// In dev, each src/features/<Feature>/harness.ts (and core's TslHarness) is a scene too, so a feature
// can be seen and captured before any real scene places it. Not in the build.
if (import.meta.env.DEV) {
  const harnesses = import.meta.glob<{ default: GameScene }>(['./features/*/harness.ts', './core/*/harness.ts']);
  for (const load of Object.values(harnesses)) scenes.push((await load()).default);
}

const params = new URLSearchParams(location.search);
const game = await Game.create({
  canvas: document.querySelector<HTMLCanvasElement>('#game')!,
  hud: document.querySelector<HTMLElement>('#hud')!,
  scenes,
  startScene: config.startScene,
  maxDpr: config.maxDpr,
  hooks: import.meta.env.DEV || params.has('hooks'),
  // ?webgl: the renderer's WebGL 2 backend even where WebGPU exists, to compare and debug.
  forceWebGL: params.has('webgl'),
});
game.start();
