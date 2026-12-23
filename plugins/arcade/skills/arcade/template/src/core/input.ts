/**
 * One input layer for touch, mouse and keyboard. Features read intents
 * (a move vector and named actions), never raw events, so every game plays on
 * a phone and a desktop from the same feature code.
 *
 *   Keyboard: WASD / arrows = move, Space = primary, Shift = secondary, Esc or P = pause
 *   Pointer:  drag anywhere = move (a stick centred where the drag began), tap = primary
 */
export type Action = 'primary' | 'secondary' | 'pause';

const KEY_ACTIONS: Record<string, Action> = {
  Space: 'primary',
  Enter: 'primary',
  ShiftLeft: 'secondary',
  ShiftRight: 'secondary',
  Escape: 'pause',
  KeyP: 'pause',
};
const KEY_MOVES: Record<string, readonly [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

/** Pixels of drag for a full-strength move, and the dead zone inside it. */
export const STICK_RADIUS = 56;
export const STICK_DEAD = 8;
/** A press shorter than this, that stayed inside the dead zone, is a tap. */
export const TAP_MS = 250;

export class Input {
  /** Move intent, each axis in [-1, 1]. x: right is positive. y: up / forward is positive. */
  readonly move = { x: 0, y: 0 };

  private readonly keys = new Set<string>();
  private readonly heldActions = new Set<Action>();
  private readonly pressedActions = new Set<Action>();
  private readonly stick = { x: 0, y: 0 };
  private readonly injected = { x: 0, y: 0 };
  private pointer: { id: number; x: number; y: number; at: number; moved: boolean } | null = null;
  private detachDom: (() => void) | null = null;

  /** True while the action is down. */
  held(action: Action): boolean {
    return this.heldActions.has(action);
  }

  /** True for the one update after the action went down. */
  pressed(action: Action): boolean {
    return this.pressedActions.has(action);
  }

  /** Called by the game after each update. */
  endFrame(): void {
    this.pressedActions.clear();
  }

  // --- raw events; the DOM listeners and the tests both call these ---

  keyDown(code: string): void {
    if (this.keys.has(code)) return;
    this.keys.add(code);
    const action = KEY_ACTIONS[code];
    if (action) this.press(action);
    this.refresh();
  }

  keyUp(code: string): void {
    this.keys.delete(code);
    const action = KEY_ACTIONS[code];
    if (action && !Object.entries(KEY_ACTIONS).some(([k, a]) => a === action && this.keys.has(k))) {
      this.release(action);
    }
    this.refresh();
  }

  pointerDown(id: number, x: number, y: number, at: number): void {
    if (this.pointer) return;
    this.pointer = { id, x, y, at, moved: false };
  }

  pointerMove(id: number, x: number, y: number): void {
    const p = this.pointer;
    if (!p || p.id !== id) return;
    const dx = x - p.x;
    const dy = y - p.y;
    const length = Math.hypot(dx, dy);
    if (length < STICK_DEAD) {
      this.stick.x = 0;
      this.stick.y = 0;
    } else {
      p.moved = true;
      const strength = Math.min(length, STICK_RADIUS) / STICK_RADIUS;
      this.stick.x = (dx / length) * strength;
      this.stick.y = (-dy / length) * strength; // screen y grows downward
    }
    this.refresh();
  }

  pointerUp(id: number, at: number): void {
    const p = this.pointer;
    if (!p || p.id !== id) return;
    if (!p.moved && at - p.at <= TAP_MS) this.pressedActions.add('primary');
    this.pointer = null;
    this.stick.x = 0;
    this.stick.y = 0;
    this.refresh();
  }

  // --- intents set directly: touch buttons in a HUD, and scripted play ---

  setMove(x: number, y: number): void {
    this.injected.x = x;
    this.injected.y = y;
    this.refresh();
  }

  press(action: Action): void {
    if (!this.heldActions.has(action)) this.pressedActions.add(action);
    this.heldActions.add(action);
  }

  release(action: Action): void {
    this.heldActions.delete(action);
  }

  reset(): void {
    this.keys.clear();
    this.heldActions.clear();
    this.pressedActions.clear();
    this.pointer = null;
    this.stick.x = this.stick.y = this.injected.x = this.injected.y = 0;
    this.refresh();
  }

  /** Listens on the element (pointer) and the window (keys). */
  attach(element: HTMLElement): void {
    this.detach();
    const down = (e: PointerEvent) => {
      element.setPointerCapture?.(e.pointerId);
      this.pointerDown(e.pointerId, e.clientX, e.clientY, e.timeStamp);
    };
    const move = (e: PointerEvent) => this.pointerMove(e.pointerId, e.clientX, e.clientY);
    const up = (e: PointerEvent) => this.pointerUp(e.pointerId, e.timeStamp);
    const keyDown = (e: KeyboardEvent) => {
      if (e.code in KEY_MOVES || e.code in KEY_ACTIONS) e.preventDefault();
      this.keyDown(e.code);
    };
    const keyUp = (e: KeyboardEvent) => this.keyUp(e.code);
    const blur = () => this.reset();
    // A phone switching apps may hide the page without a blur.
    const hidden = () => {
      if (document.visibilityState === 'hidden') this.reset();
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', hidden);
    this.detachDom = () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', hidden);
    };
  }

  detach(): void {
    this.detachDom?.();
    this.detachDom = null;
  }

  /** Keyboard wins over the stick, the stick over an injected move. */
  private refresh(): void {
    let kx = 0;
    let ky = 0;
    for (const code of this.keys) {
      const m = KEY_MOVES[code];
      if (m) {
        kx += m[0];
        ky += m[1];
      }
    }
    if (kx !== 0 || ky !== 0) {
      const length = Math.hypot(kx, ky);
      this.move.x = kx / length;
      this.move.y = ky / length;
    } else if (this.stick.x !== 0 || this.stick.y !== 0) {
      this.move.x = this.stick.x;
      this.move.y = this.stick.y;
    } else {
      this.move.x = this.injected.x;
      this.move.y = this.injected.y;
    }
  }
}
