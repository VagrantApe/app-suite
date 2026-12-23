import * as THREE from 'three';
import { color, mix, pass, positionLocal, sin, uv, vec2 } from 'three/tsl';
import { frameSphere } from '../camera';
import type { Feature, GameContext, GameScene } from '../game';
import { Resized } from '../messages';
import { cellEdge2, cellHash, cellular3, fbm2, fbm3, gameTime, noise2, noise3, triplanar } from './index';

/**
 * Dev-only proof that every src/core/tsl helper compiles and draws, on WebGPU and
 * on the WebGL 2 fallback (?webgl), and that setRenderOverride drives a TSL
 * RenderPipeline. Each swatch shows one helper as a dark-to-light ramp.
 * Row 1, left to right: noise2, noise3, fbm2, fbm3, cellHash.
 * Row 2: cellEdge2 (cracks), cellular3 (F1), triplanar(fbm2) on a box, gameTime pulse.
 */
const DARK = color(0x1d1a17);
const LIGHT = color(0xc9b99a);
const ramp = (t: THREE.Node<'float'>) => mix(DARK, LIGHT, t);

const swatches: { name: string; shape: 'sphere' | 'box'; colour: () => ReturnType<typeof ramp> }[] = [
  { name: 'noise2', shape: 'sphere', colour: () => ramp(noise2(uv().mul(vec2(8, 4)))) },
  { name: 'noise3', shape: 'sphere', colour: () => ramp(noise3(positionLocal.mul(3))) },
  { name: 'fbm2', shape: 'sphere', colour: () => ramp(fbm2(uv().mul(vec2(8, 4)), 5)) },
  { name: 'fbm3', shape: 'sphere', colour: () => ramp(fbm3(positionLocal.mul(2.5), 5)) },
  { name: 'cellHash', shape: 'sphere', colour: () => ramp(cellHash(uv().mul(vec2(16, 8)))) },
  {
    name: 'cellEdge2',
    shape: 'sphere',
    colour: () => ramp(cellEdge2(uv().mul(vec2(10, 5))).smoothstep(0, 0.08)),
  },
  { name: 'cellular3', shape: 'sphere', colour: () => ramp(cellular3(positionLocal.mul(3)).x) },
  { name: 'triplanar', shape: 'box', colour: () => ramp(triplanar((p) => fbm2(p, 4), { scale: 2.5 })) },
  { name: 'gameTime', shape: 'sphere', colour: () => ramp(sin(gameTime.mul(Math.PI)).mul(0.5).add(0.5)) },
];

const CENTRE = { x: 0, y: 0.6, z: 0 };
const RADIUS = 4.2;

function createSwatches(ctx: GameContext): Feature {
  const sphere = new THREE.SphereGeometry(0.6, 48, 24);
  const box = new THREE.BoxGeometry(0.95, 0.95, 0.95);
  const floorGeometry = new THREE.PlaneGeometry(10, 6);
  const floorMaterial = new THREE.MeshStandardMaterial({ color: 0x2b2a27, roughness: 1 });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  const materials: THREE.MeshStandardNodeMaterial[] = [];
  const meshes: THREE.Mesh[] = [];
  swatches.forEach((s, i) => {
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
    material.colorNode = s.colour();
    materials.push(material);
    const mesh = new THREE.Mesh(s.shape === 'box' ? box : sphere, material);
    const row = i < 5 ? 0 : 1;
    const col = row === 0 ? i : i - 5;
    const count = row === 0 ? 5 : 4;
    mesh.position.set((col - (count - 1) / 2) * 1.5, 0.6, row === 0 ? -0.9 : 0.9);
    mesh.rotation.set(0.5, 0.6, 0);
    mesh.name = s.name;
    meshes.push(mesh);
  });
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(3, 8, 6);
  const sky = new THREE.HemisphereLight(0xbfb8a8, 0x1e1b18, 1.2);
  ctx.scene.background = new THREE.Color(0x15130f);
  ctx.scene.add(floor, sun, sky, ...meshes);

  const frame = (aspect: number) => {
    const camera = ctx.camera;
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    camera.position.set(0, 6, 7);
    frameSphere(camera, CENTRE, RADIUS, aspect);
  };
  frame(ctx.canvas.clientWidth / Math.max(1, ctx.canvas.clientHeight));
  const offResized = Resized.on(({ aspect }) => frame(aspect));

  return {
    dispose() {
      offResized();
      ctx.scene.remove(floor, sun, sky, ...meshes);
      sphere.dispose();
      box.dispose();
      floorGeometry.dispose();
      floorMaterial.dispose();
      for (const m of materials) m.dispose();
    },
    snapshot: () => ({ swatches: swatches.map((s) => s.name) }),
  };
}

/** The pattern a post-processing feature follows: a RenderPipeline that owns the frame. */
function createPipeline(ctx: GameContext): Feature {
  const pipeline = new THREE.RenderPipeline(ctx.renderer);
  // samples: 4 keeps the MSAA the plain renderer has with antialias: true.
  const scenePass = pass(ctx.scene, ctx.camera, { samples: 4 });
  pipeline.outputNode = scenePass;
  let frames = 0;
  ctx.setRenderOverride((camera) => {
    scenePass.camera = camera; // a scene may have replaced ctx.camera
    pipeline.render();
    frames += 1;
  });
  return {
    dispose() {
      // The game clears the override on leave; the pipeline's GPU targets are ours.
      scenePass.dispose();
      pipeline.dispose();
    },
    snapshot: () => ({ frames }),
  };
}

const TslHarness: GameScene = {
  name: 'TslHarness',
  enter(ctx) {
    return { features: { swatches: createSwatches(ctx), pipeline: createPipeline(ctx) } };
  },
};

export default TslHarness;
