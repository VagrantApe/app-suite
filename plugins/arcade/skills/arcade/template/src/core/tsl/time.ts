import { uniform } from 'three/tsl';

/**
 * Seconds of game time since the current scene was entered, as a TSL float uniform.
 * Use it instead of TSL's built-in `time`, which follows the wall clock.
 *
 * The game adds the fixed step (1/60 s) on every update, so it stops while the loop
 * is paused, moves exactly with `__game.step(n)`, and starts at 0 on every scene
 * enter: a capture of a named state is the same picture every run.
 * `ctx.reducedMotion` does not stop it; a material that should hold still reads
 * the flag itself and leaves gameTime out of its graph.
 *
 * Cost: one uniform float, uploaded once per frame.
 */
export const gameTime = uniform(0);

/** The game's own: advances gameTime by one update. Features never call it. */
export function advanceGameTime(dt: number): void {
  gameTime.value += dt;
}

/** The game's own: back to 0 when a scene is entered. Features never call it. */
export function resetGameTime(): void {
  gameTime.value = 0;
}
