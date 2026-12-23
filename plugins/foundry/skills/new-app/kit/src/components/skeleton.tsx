import { useEffect } from 'react';
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { radius as radii, useColors } from '@/theme';

/** The shape of content that hasn't arrived yet. Breathes rather than sweeps; still under Reduce Motion. */
export function Skeleton({
  width = '100%',
  height,
  radius = radii.md,
  style,
}: {
  width?: DimensionValue;
  height: DimensionValue;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0.5);
  useEffect(() => {
    if (!reduceMotion) pulse.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [pulse, reduceMotion]);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: radius, borderCurve: 'continuous', backgroundColor: c.surfaceRaised }, animatedStyle, style]}
    />
  );
}
