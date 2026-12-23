import { signal } from './signals';

// Every message two features agree on is declared here, by a `core` task that
// lands before the features using it.

/** The canvas changed size. Raised by the game after the renderer and a perspective camera are updated. */
export const Resized = signal<{ width: number; height: number; aspect: number }>();
