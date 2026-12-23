/**
 * Shared TSL helpers for node materials and post-processing. Import from here:
 *   import { fbm2, cellEdge2, triplanar, gameTime } from '../../core/tsl';
 * Each is a small pure function that returns a node; nothing here touches a GPU
 * until a material using it is compiled. Every scalar noise is in [0, 1].
 */
export { cellEdge2, cellEdge3, cellHash, cellular2, cellular3, fbm2, fbm3, noise2, noise3 } from './noise';
export { triplanar, triplanarWeights, type TriplanarOptions } from './triplanar';
export { gameTime } from './time';
