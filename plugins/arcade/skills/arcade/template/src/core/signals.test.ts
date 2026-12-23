import { describe, expect, it } from 'vitest';
import { clearAllSignals, signal } from './signals';

describe('signal', () => {
  it('delivers a raised value to every subscriber', () => {
    const hit = signal<{ damage: number }>();
    const seen: number[] = [];
    hit.on((v) => seen.push(v.damage));
    hit.on((v) => seen.push(v.damage * 2));
    hit.raise({ damage: 3 });
    expect(seen).toEqual([3, 6]);
  });

  it('stops delivering after unsubscribe', () => {
    const tick = signal<number>();
    const seen: number[] = [];
    const off = tick.on((v) => seen.push(v));
    tick.raise(1);
    off();
    tick.raise(2);
    expect(seen).toEqual([1]);
  });

  it('clearAllSignals drops every listener', () => {
    const a = signal<number>();
    let count = 0;
    a.on(() => count++);
    clearAllSignals();
    a.raise(1);
    expect(count).toBe(0);
  });
});
