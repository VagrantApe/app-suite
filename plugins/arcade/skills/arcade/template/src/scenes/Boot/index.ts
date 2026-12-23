import * as THREE from 'three';
import type { Feature, GameContext, GameScene } from '../../core/game';

// The scaffold's placeholder: a cube the move intent pushes around. It proves
// the loop, the input layer and the renderer. The first real scene replaces it.
function createCube(ctx: GameContext): Feature {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshStandardMaterial({ color: 0x4cc9f0 });
  const cube = new THREE.Mesh(geometry, material);
  cube.position.y = 0.5;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x2a3340 }),
  );
  ground.rotation.x = -Math.PI / 2;
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(4, 8, 6);
  const sky = new THREE.HemisphereLight(0xbfd9ff, 0x20242a, 1.2);
  ctx.scene.add(cube, ground, sun, sky);

  return {
    update(dt) {
      cube.position.x += ctx.input.move.x * 4 * dt;
      cube.position.z -= ctx.input.move.y * 4 * dt;
      if (!ctx.reducedMotion) cube.rotation.y += dt;
    },
    dispose() {
      ctx.scene.remove(cube, ground, sun, sky);
      geometry.dispose();
      material.dispose();
      ground.geometry.dispose();
      ground.material.dispose();
    },
    snapshot: () => ({ x: cube.position.x, z: cube.position.z }),
  };
}

const Boot: GameScene = {
  name: 'Boot',
  enter: (ctx) => ({ features: { cube: createCube(ctx) } }),
};

export default Boot;
