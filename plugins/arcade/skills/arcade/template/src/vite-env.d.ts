/// <reference types="vite/client" />

interface Window {
  __game?: import('./core/game').GameHooks;
  /** Same object as __game, under the name the canvas inspector looks for. */
  __THREE_GAME_TEST_HOOKS__?: import('./core/game').GameHooks;
  __THREE_GAME_DIAGNOSTICS__?: import('./core/game').Diagnostics;
}
