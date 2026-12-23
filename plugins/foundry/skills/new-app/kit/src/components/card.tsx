import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, spacing, useColors } from '@/theme';

import { PressableScale } from './pressable-scale';
import { Txt } from './text';

/**
 * A raised content card: surface + hairline together (in the dark a shadow
 * alone is invisible). Pass `onPress` to make the whole card a button, and
 * `glow` for the one hero card on a screen (accent wash + soft halo).
 */
export function Card({
  children,
  onPress,
  accessibilityLabel,
  glow,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  glow?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const base: ViewStyle = {
    padding: spacing.md,
    gap: spacing.xs,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: glow ? `${c.accent}55` : c.separator,
    backgroundColor: c.surface,
    ...(glow && {
      experimental_backgroundImage: `linear-gradient(135deg, ${c.accentSoft} 0%, ${c.surface} 70%)`,
      boxShadow: `0 0 28px ${c.accent}22`,
    }),
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <PressableScale scaleTo={0.98} accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={[base, style]}>
      {children}
    </PressableScale>
  );
}

/** Small accent pill marking a paid feature. */
export function ProBadge({ label = 'PRO' }: { label?: string }) {
  const c = useColors();
  return (
    <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.full, backgroundColor: c.accentSoft }}>
      <Txt variant="overline" style={{ color: c.accent, fontSize: 10, letterSpacing: 1 }}>
        {label}
      </Txt>
    </View>
  );
}
