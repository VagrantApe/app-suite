import { describe, expect, it } from 'vitest';
import { fitDistance } from './camera';

describe('fitDistance', () => {
  it('uses the vertical field of view in landscape', () => {
    // 60 degrees vertical: radius / sin(30 degrees) = 2 * radius
    expect(fitDistance(5, 60, 16 / 9)).toBeCloseTo(10);
  });

  it('backs off in portrait, where the horizontal view is narrower', () => {
    expect(fitDistance(5, 60, 9 / 16)).toBeGreaterThan(fitDistance(5, 60, 16 / 9));
  });

  it('is the same at a square aspect in both directions', () => {
    expect(fitDistance(5, 60, 1)).toBeCloseTo(10);
  });
});
