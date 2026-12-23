import { describe, expect, it } from 'vitest';
import { Input, STICK_RADIUS } from './input';

describe('Input', () => {
  it('turns keys into a unit-length move', () => {
    const input = new Input();
    input.keyDown('KeyW');
    expect(input.move).toEqual({ x: 0, y: 1 });
    input.keyDown('KeyD');
    expect(Math.hypot(input.move.x, input.move.y)).toBeCloseTo(1);
    input.keyUp('KeyW');
    input.keyUp('KeyD');
    expect(input.move).toEqual({ x: 0, y: 0 });
  });

  it('reports pressed for one frame and held until release', () => {
    const input = new Input();
    input.keyDown('Space');
    expect(input.pressed('primary')).toBe(true);
    input.endFrame();
    expect(input.pressed('primary')).toBe(false);
    expect(input.held('primary')).toBe(true);
    input.keyUp('Space');
    expect(input.held('primary')).toBe(false);
  });

  it('turns a drag into a stick, with screen-up as forward', () => {
    const input = new Input();
    input.pointerDown(1, 100, 100, 0);
    input.pointerMove(1, 100, 100 - STICK_RADIUS * 2);
    expect(input.move.x).toBeCloseTo(0);
    expect(input.move.y).toBeCloseTo(1);
    input.pointerUp(1, 900);
    expect(input.move).toEqual({ x: 0, y: 0 });
    expect(input.pressed('primary')).toBe(false);
  });

  it('turns a short still press into a primary tap', () => {
    const input = new Input();
    input.pointerDown(1, 50, 50, 0);
    input.pointerUp(1, 120);
    expect(input.pressed('primary')).toBe(true);
  });

  it('accepts injected intents for touch buttons and scripted play', () => {
    const input = new Input();
    input.setMove(-1, 0);
    expect(input.move).toEqual({ x: -1, y: 0 });
    input.press('secondary');
    expect(input.pressed('secondary')).toBe(true);
    input.release('secondary');
    expect(input.held('secondary')).toBe(false);
  });
});
