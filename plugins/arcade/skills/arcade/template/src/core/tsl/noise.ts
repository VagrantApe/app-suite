/**
 * Procedural noise for TSL node materials. Thin wrappers over three's MaterialX
 * noise (`mx_*` in three/tsl), normalised so every scalar result is in [0, 1].
 * Inputs are TSL nodes: a vec2 for the `2` helpers, a vec3 for the `3` helpers
 * (`positionWorld.xz.mul(0.5)`, `positionLocal`, `uv().mul(8)`...). Scale the input
 * to set the feature size: one unit of input is about one noise cell.
 *
 * Cost is per pixel (per vertex in a positionNode), measured in Perlin lookups:
 * a 2D lookup is ~4 hashed gradients, 3D ~8. Stay near three fbm octaves on
 * full-screen surfaces for the phone budget.
 */
import type { Node } from 'three';
import {
  mx_cell_noise_float,
  mx_fractal_noise_float,
  mx_fractal_noise_float_2d,
  mx_noise_float,
  mx_worley_noise_vec2,
  mx_worley_noise_vec3,
} from 'three/tsl';

/**
 * Smooth gradient (Perlin) noise over a vec2, in [0, 1], 0.5 on average.
 * Cost: one 2D Perlin lookup.
 */
export function noise2(p: Node): Node<'float'> {
  return mx_noise_float(p, 0.5, 0.5).clamp(0, 1);
}

/**
 * Smooth gradient (Perlin) noise over a vec3, in [0, 1], 0.5 on average.
 * Cost: one 3D Perlin lookup.
 */
export function noise3(p: Node): Node<'float'> {
  return mx_noise_float(p, 0.5, 0.5).clamp(0, 1);
}

/** Sum of amplitudes 1, gain, gain^2... over `octaves`: the range of a raw fbm sum. */
function fbmRange(octaves: number, gain: number): number {
  let sum = 0;
  for (let i = 0, a = 1; i < octaves; i++, a *= gain) sum += a;
  return sum;
}

/**
 * Fractal Brownian motion over a vec2: `octaves` layers of noise2, each `lacunarity`
 * times finer and `gain` times weaker. In [0, 1], 0.5 on average; grime, stains, dirt.
 * `octaves` is a JS number (a compile-time loop count). Cost: `octaves` 2D Perlin lookups.
 */
export function fbm2(p: Node, octaves = 4, lacunarity = 2, gain = 0.5): Node<'float'> {
  return mx_fractal_noise_float_2d(p, octaves, lacunarity, gain)
    .div(fbmRange(octaves, gain))
    .mul(0.5)
    .add(0.5)
    .clamp(0, 1);
}

/**
 * Fractal Brownian motion over a vec3. Same as fbm2 in space: no stretching on
 * curved or vertical surfaces. Cost: `octaves` 3D Perlin lookups.
 */
export function fbm3(p: Node, octaves = 4, lacunarity = 2, gain = 0.5): Node<'float'> {
  return mx_fractal_noise_float(p, octaves, lacunarity, gain)
    .div(fbmRange(octaves, gain))
    .mul(0.5)
    .add(0.5)
    .clamp(0, 1);
}

/**
 * A hash in [0, 1), constant over each integer cell of `p` (float, vec2, vec3 or
 * vec4): per-cell or per-object randomness. `hash(positionWorld.xz.mul(4))` gives
 * 25 cm tiles of random values; `hash(float(id))` a value per id. Not smooth: for
 * smooth variation use noise2 / noise3. Cost: one integer hash, no lookups.
 * (three's own `hash` from three/tsl takes a uint seed; this one takes positions.)
 */
export function cellHash(p: Node): Node<'float'> {
  return mx_cell_noise_float(p);
}

/**
 * Voronoi / cellular distances over a vec2: `.x` is the distance to the nearest
 * feature point (F1), `.y` to the second nearest (F2), in cell units (0 to ~1.5).
 * `jitter` 0 gives a square grid, 1 fully random cells. Cost: 9 cell visits.
 */
export function cellular2(p: Node, jitter: Node | number = 1): Node<'vec2'> {
  // mx_worley_noise_vec2 returns squared distances.
  return mx_worley_noise_vec2(p, jitter).sqrt();
}

/** Voronoi / cellular distances over a vec3 (`.x` F1, `.y` F2). Cost: 27 cell visits. */
export function cellular3(p: Node, jitter: Node | number = 1): Node<'vec2'> {
  // metric 1 is squared euclidean; .xy drops F3.
  return mx_worley_noise_vec3(p, jitter, 1).xy.sqrt();
}

/**
 * Distance from the border between two Voronoi cells over a vec2 (F2 - F1): 0 on
 * the border, rising inside a cell. Cracks: `cellEdge2(p).smoothstep(0, 0.05).oneMinus()`
 * is 1 on a crack line ~0.05 cells wide. Cost: as cellular2.
 */
export function cellEdge2(p: Node, jitter: Node | number = 1): Node<'float'> {
  const d = cellular2(p, jitter);
  return d.y.sub(d.x);
}

/** cellEdge2 over a vec3: cracks that run across corners without seams. Cost: as cellular3. */
export function cellEdge3(p: Node, jitter: Node | number = 1): Node<'float'> {
  const d = cellular3(p, jitter);
  return d.y.sub(d.x);
}
