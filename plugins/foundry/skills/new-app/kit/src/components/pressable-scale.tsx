import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { motion } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** How far to shrink while held. Larger surfaces need less. */
  scaleTo?: number;
};

/**
 * Press feedback on the UI thread, so a control still responds while the map
 * is rendering or a query is running. Springs, so a quick tap turns around smoothly.
 */
export function PressableScale({ style, scaleTo = 0.96, onPressIn, onPressOut, ...rest }: PressableScaleProps) {
  const progress = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 - progress.value * (1 - scaleTo) }] }));
  return (
    <AnimatedPressable
      style={[style, animatedStyle]}
      onPressIn={(e) => {
        progress.value = withSpring(1, motion.spring.snappy);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        progress.value = withSpring(0, motion.spring.gentle);
        onPressOut?.(e);
      }}
      {...rest}
    />
  );
}
