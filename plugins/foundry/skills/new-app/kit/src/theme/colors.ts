/**
 * Dark-only palette. Each app replaces these values with its own look (name it
 * here, e.g. "Lantern dark"): near-black surfaces that step up in lightness,
 * and ONE accent for the single primary action on each screen.
 *
 * Keep the keys; components read them by name.
 */
const night = {
  background: '#0B0B0F',
  surface: '#15151B',
  surfaceRaised: '#1F1F27',
  border: '#2E2E38',
  separator: '#23232B',
  text: '#F3F2F7',
  textSecondary: '#A9A8B5',
  textTertiary: '#6F6E7C',
  /** The one call to action per screen. */
  accent: '#7C9CFF',
  accentSoft: '#1E2645',
  onAccent: '#0A0F24',
  danger: '#FF6B6B',
  dangerSoft: '#3A1719',
  success: '#6FDB95',
  successSoft: '#14301F',
  /** Backdrop behind sheets and floating chrome. */
  scrim: 'rgba(0,0,0,0.6)',
  /** Fallback fill for GlassSurface where Liquid Glass isn't available. */
  glassFallback: 'rgba(27,27,34,0.96)',
  /** Tint over Liquid Glass. */
  glassTint: 'rgba(21,21,27,0.55)',
} as const;

export type Palette = Record<keyof typeof night, string>;

export const palette: Palette = night;

export function useColors(): Palette {
  return night;
}
