import * as THREE from 'three';
import { FrameSlot } from './frame';
import { Input, type Action } from './input';
import { Loop } from './loop';
import { Resized } from './messages';
import { Rng } from './rng';
import { clearAllSignals } from './signals';
import { advanceGameTime, resetGameTime } from './tsl/time';

/** One vertical slice of the game, created by a scene. */
export interface Feature {
  update?(dt: number): void;
  /** Removes everything the feature added: objects, DOM, listeners, GPU resources. */
  dispose(): void;
  /** Plain data describing the feature's state, for tests and captures. */
  snapshot?(): object;
}

/** What a scene returns from enter(). */
export interface SceneInstance {
  features: Record<string, Feature>;
  /** Named setups a test or capture can jump to, e.g. `game-over`. Listed in GameScene.states. */
  states?: Record<string, () => void>;
  update?(dt: number): void;
  dispose?(): void;
}

/** The default export of src/scenes/<Scene>/index.ts. */
export interface GameScene {
  name: string;
  /** Names of the keys in SceneInstance.states. Unique across the game. */
  states?: readonly string[];
  enter(ctx: GameContext): SceneInstance;
}

export interface GameContext {
  readonly scene: THREE.Scene;
  /** A fresh perspective camera per scene. A scene may replace it. */
  camera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  /**
   * WebGPURenderer, already initialised. Its backend is WebGPU, or WebGL 2 where the
   * browser has no WebGPU (or the page was opened with ?webgl); see Diagnostics.backend.
   */
  readonly renderer: THREE.WebGPURenderer;
  readonly canvas: HTMLCanvasElement;
  /** Full-screen overlay for HUD and menus. It ignores pointers; give interactive children `pointer-events: auto`. */
  readonly hud: HTMLElement;
  readonly input: Input;
  readonly rng: Rng;
  /** True when ambient motion should hold still (captures, the player's OS setting). */
  reducedMotion: boolean;
  /** Switches scene after the current update. */
  goto(scene: string): void;
  /**
   * Takes over drawing the frame: the game calls `render(camera)` instead of
   * `renderer.render(scene, camera)`, with the camera of that frame (ctx.camera, which a
   * scene may replace). For a TSL RenderPipeline: `ctx.setRenderOverride((camera) => {
   * scenePass.camera = camera; pipeline.render(); })`. Pass null to give the frame back.
   * Cleared automatically when the scene is left. One owner at a time: a second
   * override replacing a live one warns.
   */
  setRenderOverride(render: ((camera: THREE.Camera) => void) | null): void;
}

export interface Diagnostics {
  /** Which backend the renderer runs on: WebGPU, or its WebGL 2 fallback. */
  backend: 'webgpu' | 'webgl2';
  /** True while a feature has taken over the frame with setRenderOverride. */
  renderOverride: boolean;
  frame: number;
  elapsed: number;
  scene: string;
  state: Record<string, unknown>;
  /**
   * calls and triangles: draw calls and triangles of the last frame (all its render
   * passes, a post-processing pipeline's included). Without an override this includes
   * the renderer's output pass (1 call, 1 triangle: the colour-space conversion from
   * its framebuffer target to the canvas), so an empty scene reports 1. geometries and textures: live GPU
   * resources now (textures counts render targets' attachments too).
   */
  renderer: { calls: number; triangles: number; geometries: number; textures: number };
  canvas: { clientWidth: number; clientHeight: number; width: number; height: number; dpr: number };
}

/** window.__game: how tests, captures and scripted play drive the game. */
export interface GameHooks {
  seed(value: number): void;
  /** Opens a scene by name, or a scene's named state. Throws for an unknown name. */
  setState(name: string): { state: string };
  setPausedForScreenshot(paused: boolean): void;
  setReducedMotion(enabled: boolean): void;
  hideDebugUi(hidden: boolean): void;
  /** Runs n fixed updates (1/60 s each) and renders. Pause first for an exact count. */
  step(frames: number): Diagnostics;
  setMove(x: number, y: number): void;
  press(action: Action): void;
  release(action: Action): void;
  snapshot(): Diagnostics;
}

export interface GameOptions {
  canvas: HTMLCanvasElement;
  hud: HTMLElement;
  scenes: readonly GameScene[];
  startScene: string;
  maxDpr: number;
  /** Publishes window.__game. On in dev, and in a build opened with ?hooks. */
  hooks: boolean;
  /** Uses the renderer's WebGL 2 backend even where WebGPU exists (the ?webgl switch). */
  forceWebGL?: boolean;
}

export class Game {
  private readonly ctx: GameContext;
  private readonly loop: Loop;
  private readonly scenes = new Map<string, GameScene>();
  private current: { def: GameScene; instance: SceneInstance } | null = null;
  private pending: string | null = null;
  private frame = 0;
  private elapsed = 0;
  private readonly frameSlot = new FrameSlot<THREE.Camera>();
  /** Fixed once init() has picked it (WebGPU, or the WebGL 2 fallback). */
  private readonly backend: Diagnostics['backend'];

  /**
   * Creates the renderer, waits for its GPU device (WebGPU, or the WebGL 2 fallback),
   * then builds the game and enters the start scene. window.__game exists only once
   * this resolves.
   */
  static async create(options: GameOptions): Promise<Game> {
    const renderer = new THREE.WebGPURenderer({
      canvas: options.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      forceWebGL: options.forceWebGL ?? false,
    });
    await renderer.init();
    return new Game(options, renderer);
  }

  private constructor(
    private readonly options: GameOptions,
    renderer: THREE.WebGPURenderer,
  ) {
    const { canvas, hud } = options;
    // The game ends each frame itself (render() below), so renderer.info counts one
    // game frame however many passes it has, and nodes that update once per frame
    // (a RenderPipeline's scene pass) do so exactly once per drawn frame, also in step().
    renderer.frameAutoUpdate = false;
    this.backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl2';
    // Built in: a scene with nothing in it. A test leaves to it to prove a
    // scene cleaned up after itself, whatever other scenes the game has.
    this.scenes.set('Empty', { name: 'Empty', enter: () => ({ features: {} }) });
    for (const def of options.scenes) this.scenes.set(def.name, def);
    this.ctx = {
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(),
      renderer,
      canvas,
      hud,
      input: new Input(),
      rng: new Rng(Date.now()),
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      goto: (scene) => {
        this.pending = scene;
      },
      setRenderOverride: (render) => this.frameSlot.set(render),
    };
    this.ctx.input.attach(canvas);
    this.loop = new Loop(this.update, this.render);
    new ResizeObserver(() => this.resize()).observe(canvas);
    if (options.hooks) this.installHooks();
    this.enter(options.startScene);
    this.resize();
  }

  start(): void {
    this.loop.start();
  }

  private readonly update = (dt: number): void => {
    const now = this.current;
    if (now) {
      for (const feature of Object.values(now.instance.features)) feature.update?.(dt);
      now.instance.update?.(dt);
    }
    this.ctx.input.endFrame();
    this.elapsed += dt;
    advanceGameTime(dt);
    if (this.pending) {
      const next = this.pending;
      this.pending = null;
      this.enter(next);
    }
  };

  private readonly render = (): void => {
    const { renderer, scene, camera } = this.ctx;
    renderer.updateFrame();
    this.frameSlot.render(camera, () => renderer.render(scene, camera));
    this.frame += 1;
    if (this.options.hooks) window.__THREE_GAME_DIAGNOSTICS__ = this.diagnostics();
  };

  private enter(name: string): void {
    const def = this.scenes.get(name);
    if (!def) throw new Error(`Unknown scene: ${name}. Known: ${[...this.scenes.keys()].join(', ')}`);
    this.leave();
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
    camera.position.set(0, 5, 10);
    camera.lookAt(0, 0, 0);
    this.ctx.camera = camera;
    resetGameTime();
    this.current = { def, instance: def.enter(this.ctx) };
    this.resize();
  }

  private leave(): void {
    const now = this.current;
    if (!now) return;
    for (const feature of Object.values(now.instance.features)) feature.dispose();
    now.instance.dispose?.();
    this.current = null;
    this.frameSlot.clear();
    clearAllSignals();
    this.ctx.input.reset();
    const { scene, hud } = this.ctx;
    // A feature that left something behind leaks it on every restart.
    if (scene.children.length > 0 || hud.childElementCount > 0) {
      console.warn(
        `Scene ${now.def.name} left ${scene.children.length} objects and ${hud.childElementCount} HUD elements behind; a dispose() is incomplete.`,
      );
      scene.clear();
      hud.replaceChildren();
    }
    scene.background = null;
    scene.environment = null;
    scene.fog = null;
  }

  private resize(): void {
    const { canvas, renderer, camera } = this.ctx;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.options.maxDpr));
    renderer.setSize(width, height, false);
    const aspect = width / height;
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    Resized.raise({ width, height, aspect });
  }

  private diagnostics(): Diagnostics {
    const { renderer, canvas } = this.ctx;
    const state: Record<string, unknown> = {};
    if (this.current) {
      for (const [name, feature] of Object.entries(this.current.instance.features)) {
        if (feature.snapshot) state[name] = feature.snapshot();
      }
    }
    const { info } = renderer;
    return {
      backend: this.backend,
      renderOverride: this.frameSlot.active,
      frame: this.frame,
      elapsed: this.elapsed,
      scene: this.current?.def.name ?? '',
      state,
      renderer: {
        // info.render.calls counts render() calls since start; drawCalls is this frame's draws.
        calls: info.render.drawCalls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
      },
      canvas: {
        clientWidth: canvas.clientWidth,
        clientHeight: canvas.clientHeight,
        width: canvas.width,
        height: canvas.height,
        dpr: renderer.getPixelRatio(),
      },
    };
  }

  private installHooks(): void {
    const { input, rng } = this.ctx;
    const hooks: GameHooks = {
      seed: (value) => rng.reseed(value),
      setState: (name) => {
        const owner = this.scenes.has(name)
          ? name
          : [...this.scenes.values()].find((s) => s.states?.includes(name))?.name;
        if (!owner) throw new Error(`Unknown test state: ${name}`);
        this.pending = null;
        this.enter(owner);
        if (owner !== name) {
          const setup = this.current?.instance.states?.[name];
          if (!setup) throw new Error(`Scene ${owner} lists state ${name} but its instance has no such setup`);
          setup();
        }
        this.render();
        return { state: name };
      },
      setPausedForScreenshot: (paused) => {
        this.loop.paused = paused;
      },
      setReducedMotion: (enabled) => {
        this.ctx.reducedMotion = enabled;
      },
      hideDebugUi: (hidden) => {
        document.body.toggleAttribute('data-debug-hidden', hidden);
      },
      step: (frames) => {
        this.loop.step(frames);
        return this.diagnostics();
      },
      setMove: (x, y) => input.setMove(x, y),
      press: (action) => input.press(action),
      release: (action) => input.release(action),
      snapshot: () => this.diagnostics(),
    };
    window.__game = hooks;
    window.__THREE_GAME_TEST_HOOKS__ = hooks;
  }
}
