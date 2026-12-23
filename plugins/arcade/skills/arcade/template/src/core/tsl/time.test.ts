import { describe, expect, it } from 'vitest';
import { advanceGameTime, gameTime, resetGameTime } from './time';

describe('gameTime', () => {
  it('is a uniform node the game advances by the fixed step and resets per scene', () => {
    expect(gameTime.isNode).toBe(true);
    resetGameTime();
    for (let i = 0; i < 60; i++) advanceGameTime(1 / 60);
    expect(gameTime.value).toBeCloseTo(1, 10);
    resetGameTime();
    expect(gameTime.value).toBe(0);
  });
});
