import { describe, expect, it } from 'vitest';
import { Rng } from './rng';

describe('Rng', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect([a.next(), a.next(), a.next()]).toEqual([b.next(), b.next(), b.next()]);
  });

  it('stays inside its ranges', () => {
    const r = new Rng(7);
    for (let i = 0; i < 500; i++) {
      const f = r.range(-2, 3);
      expect(f).toBeGreaterThanOrEqual(-2);
      expect(f).toBeLessThan(3);
      const n = r.int(1, 6);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(6);
    }
  });

  it('reseed restarts the sequence', () => {
    const r = new Rng(5);
    const first = r.next();
    r.reseed(5);
    expect(r.next()).toBe(first);
  });
});
