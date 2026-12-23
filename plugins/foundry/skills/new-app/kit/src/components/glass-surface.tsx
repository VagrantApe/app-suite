import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { View, type ViewProps } from 'react-native';

import { palette, shadows } from '@/theme';

/** Checked once: the answer can't change while the app is running. */
export const HAS_LIQUID_GLASS = isLiquidGlassAvailable();

/**
 * Floating chrome: sheets, toolbars, cards over imagery.
 * Liquid Glass on iOS 26+, and everywhere else a translucent raised surface
 * with a hairline and shadow (how Material draws floating containers).
 */
export function GlassSurface({ interactive = false, style, ...rest }: ViewProps & { interactive?: boolean }) {
  if (HAS_LIQUID_GLASS) {
    return (
      <GlassView
        glassEffectStyle="regular"
        tintColor={palette.glassTint}
        colorScheme="dark"
        isInteractive={interactive}
        style={[{ borderCurve: 'continuous' }, style]}
        {...rest}
      />
    );
  }
  return (
    <View
      style={[
        {
          backgroundColor: palette.glassFallback,
          borderWidth: 1,
          borderColor: palette.border,
          boxShadow: shadows.floating,
          borderCurve: 'continuous',
        },
        style,
      ]}
      {...rest}
    />
  );
}
