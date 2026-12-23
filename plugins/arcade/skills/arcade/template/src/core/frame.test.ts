import { describe, expect, it, vi } from 'vitest';
import { FrameSlot } from './frame';

describe('FrameSlot', () => {
  it('runs the default render when nothing has taken over the frame', () => {
    const slot = new FrameSlot<string>();
    const fallback = vi.fn();
    slot.render('cam', fallback);
    expect(fallback).toHaveBeenCalledOnce();
    expect(slot.active).toBe(false);
  });

  it('runs the override instead, with the camera of this frame', () => {
    const slot = new FrameSlot<string>();
    const fallback = vi.fn();
    const override = vi.fn();
    slot.set(override);
    slot.render('first', fallback);
    slot.render('second', fallback);
    expect(fallback).not.toHaveBeenCalled();
    expect(override.mock.calls).toEqual([['first'], ['second']]);
  });

  it('goes back to the default after set(null) or clear()', () => {
    const slot = new FrameSlot<string>();
    const fallback = vi.fn();
    slot.set(() => {});
    slot.set(null);
    slot.render('cam', fallback);
    slot.set(() => {});
    slot.clear();
    slot.render('cam', fallback);
    expect(fallback).toHaveBeenCalledTimes(2);
  });

  it('warns when a second override replaces a live one', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const slot = new FrameSlot<string>();
    const a = vi.fn();
    const b = vi.fn();
    slot.set(a);
    slot.set(b);
    slot.render('cam', () => {});
    expect(warn).toHaveBeenCalledOnce();
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
