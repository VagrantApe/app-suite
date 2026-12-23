// Project-wide settings. Settings lane: the conductor changes this file.
export const config = {
  title: '__GAME__',
  /** Folder name under src/scenes/ that the game opens on. */
  startScene: 'Boot',
  /** Cap on devicePixelRatio. 2 keeps phones cool; raise it only with a measured reason. */
  maxDpr: 2,
} as const;
