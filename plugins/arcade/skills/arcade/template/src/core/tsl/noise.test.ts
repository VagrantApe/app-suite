import { describe, expect, it } from 'vitest';
import { vec2, vec3 } from 'three/tsl';
import { cellEdge2, cellEdge3, cellHash, cellular2, cellular3, fbm2, fbm3, noise2, noise3, triplanar, triplanarWeights } from './index';

// Node graphs build in Node without a GPU; whether they compile is proven on both
// backends by TslHarness (tsl.spec.ts).
describe('TSL helpers', () => {
  it('each returns a node', () => {
    const p2 = vec2(1, 2);
    const p3 = vec3(1, 2, 3);
    const nodes = [
      noise2(p2),
      noise3(p3),
      fbm2(p2),
      fbm3(p3, 3),
      cellHash(p2),
      cellular2(p2),
      cellular3(p3),
      cellEdge2(p2, 0.8),
      cellEdge3(p3),
      triplanarWeights(),
      triplanar((uv) => fbm2(uv), { scale: 2 }),
    ];
    for (const node of nodes) expect(node.isNode).toBe(true);
  });
});
