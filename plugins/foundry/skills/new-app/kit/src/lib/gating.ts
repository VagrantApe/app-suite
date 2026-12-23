/**
 * Free vs Pro: the only place that decides what's paid. The free tier must be
 * genuinely useful on its own; gate only what's listed here, and say why in
 * CONTEXT.md. Screens ask `isUnlocked`, never `isPro` directly.
 */
// TODO(app): the real Pro features (CONTEXT.md → Free vs Pro).
export type Feature = 'example';

export const PRO_FEATURES: { id: Feature; title: string; detail: string; sf: string; md: string }[] = [
  { id: 'example', title: 'Example feature', detail: 'Replace with the first Pro feature.', sf: 'sparkles', md: 'auto_awesome' },
];

/**
 * False until RevenueCat products exist for this app. While false, release
 * builds show Simulate Pro (Settings → Testing) so a sideloaded build can be
 * tested end to end. Flip to true before submitting.
 */
export const PURCHASES_LIVE = false;

export function isUnlocked(feature: Feature, isPro: boolean): boolean {
  return isPro || !PRO_FEATURES.some((f) => f.id === feature);
}
