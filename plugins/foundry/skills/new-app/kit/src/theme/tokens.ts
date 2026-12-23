import { Platform, type TextStyle } from 'react-native';

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  row: 12,
} as const;

/** Corner radii. Squarer for tools, rounder for gadgets: tune per app. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  full: 9999,
} as const;

export const monoFamily = process.env.EXPO_OS === 'ios' ? 'ui-monospace' : 'monospace';

/**
 * The heading face: Bricolage Grotesque Bold, embedded by the expo-font plugin.
 * iOS looks it up by PostScript name; Android by the registered family plus weight.
 */
export const displayFont = Platform.select<TextStyle>({
  ios: { fontFamily: 'BricolageGrotesque-Bold' },
  android: { fontFamily: 'BricolageGrotesque', fontWeight: '700' },
  default: { fontWeight: '700' },
});

export const type = {
  hero: { fontSize: 40, letterSpacing: -1, ...displayFont },
  display: { fontSize: 30, letterSpacing: -0.6, ...displayFont },
  title: { fontSize: 21, letterSpacing: -0.3, ...displayFont },
  headline: { fontSize: 16, fontWeight: '600' },
  body: { fontSize: 16, fontWeight: '400' },
  callout: { fontSize: 15, fontWeight: '400' },
  subhead: { fontSize: 14, fontWeight: '400' },
  footnote: { fontSize: 13, fontWeight: '400' },
  caption: { fontSize: 12, fontWeight: '500' },
  overline: { fontSize: 11, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase' },
  stat: { fontSize: 22, fontWeight: '600', fontFamily: monoFamily, fontVariant: ['tabular-nums'], letterSpacing: -0.6 },
  mono: { fontSize: 13, fontWeight: '500', fontFamily: monoFamily, fontVariant: ['tabular-nums'] },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

/** Depth = raised surface + hairline + shadow together; in the dark a shadow alone is invisible. */
export const shadows = {
  raised: '0 6px 20px rgba(0,0,0,0.45)',
  floating: '0 10px 32px rgba(0,0,0,0.55)',
  glow: (color: string) => `0 0 18px ${color}66`,
} as const;

export const motion = {
  /** State feedback: press, toggle. */
  fast: 150,
  /** Element enter and exit. */
  base: 240,
  spring: {
    /** Press and release: quick, no visible overshoot. */
    snappy: { damping: 22, stiffness: 320, mass: 0.8 },
    /** Things arriving: cards, sheets. A touch of overshoot. */
    arrive: { damping: 18, stiffness: 220, mass: 0.9 },
    /** Release back to rest. */
    gentle: { damping: 20, stiffness: 180, mass: 1 },
  },
} as const;
