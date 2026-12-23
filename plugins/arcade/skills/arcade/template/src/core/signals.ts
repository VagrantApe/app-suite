/**
 * Typed message channel between features. A message is declared once in
 * core/messages.ts; one feature raises it, others subscribe. Features never
 * import each other.
 */
export interface Signal<T> {
  raise(value: T): void;
  /** Subscribes; returns the unsubscribe function. Call it in dispose(). */
  on(listener: (value: T) => void): () => void;
  clear(): void;
}

const all = new Set<Signal<never>>();

export function signal<T = void>(): Signal<T> {
  const listeners = new Set<(value: T) => void>();
  const s: Signal<T> = {
    raise(value) {
      for (const listener of [...listeners]) listener(value);
    },
    on(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    clear() {
      listeners.clear();
    },
  };
  all.add(s as Signal<never>);
  return s;
}

/** Drops every listener on every signal. The game calls it on a scene change. */
export function clearAllSignals(): void {
  for (const s of all) s.clear();
}
