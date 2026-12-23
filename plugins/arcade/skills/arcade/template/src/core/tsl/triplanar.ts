/**
 * Triplanar projection for procedural patterns: a 2D pattern laid on a surface
 * from the three world axes and blended by the surface normal, so it needs no UVs
 * and does not stretch on walls, slopes or rounded edges.
 * For image textures use three's own `triplanarTexture` from three/tsl.
 */
import type { Node } from 'three';
import { float, normalWorld, positionWorld, vec3 } from 'three/tsl';

export interface TriplanarOptions {
  /** Pattern cells per world unit. Default 1. */
  scale?: Node<'float'> | number;
  /** How hard the blend between the three projections is: 1 soft, 8 crisp. Default 4. */
  sharpness?: number;
  /** Where to sample. Default positionWorld; pass positionLocal for a pattern that moves with the object. */
  position?: Node<'vec3'>;
  /** Blend normal. Default normalWorld; pass normalLocal with positionLocal. */
  normal?: Node<'vec3'>;
}

/**
 * Blend weights of the three projections (x: the YZ plane, y: XZ, z: XY), summing to 1.
 * Cost: an abs, a pow and a divide.
 */
export function triplanarWeights(normal: Node<'vec3'> = normalWorld, sharpness = 4): Node<'vec3'> {
  const w = normal.abs().pow(vec3(sharpness));
  return w.div(w.x.add(w.y).add(w.z));
}

/**
 * Evaluates `pattern` (a function of a vec2 node returning a float or vec3 node)
 * on the YZ, XZ and XY planes of `position * scale`, blended by triplanarWeights.
 * Example: `triplanar((uv) => fbm2(uv), { scale: 2 })`.
 * Cost: three times the pattern's cost, plus the weights.
 */
export function triplanar(pattern: (uv: Node<'vec2'>) => Node<'float'>, options?: TriplanarOptions): Node<'float'>;
export function triplanar(pattern: (uv: Node<'vec2'>) => Node<'vec3'>, options?: TriplanarOptions): Node<'vec3'>;
export function triplanar(
  pattern: (uv: Node<'vec2'>) => Node<'float'> | Node<'vec3'>,
  options: TriplanarOptions = {},
): Node<'float'> | Node<'vec3'> {
  const { scale = 1, sharpness = 4, position = positionWorld, normal = normalWorld } = options;
  const p = position.mul(typeof scale === 'number' ? float(scale) : scale);
  const w = triplanarWeights(normal, sharpness);
  // Weighted sum; typed as vec3 here only so the overloads above can share one body.
  const sample = (uv: Node<'vec2'>, weight: Node<'float'>) => (pattern(uv) as Node<'vec3'>).mul(weight);
  return sample(p.yz, w.x).add(sample(p.xz, w.y)).add(sample(p.xy, w.z));
}
