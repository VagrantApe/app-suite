import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

type Names = Exclude<SymbolViewProps['name'], string>;

export type IconProps = {
  sf: NonNullable<Names['ios']>;
  md: NonNullable<Names['android']>;
  size?: number;
  color: ColorValue;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  style?: StyleProp<ViewStyle>;
};

/** SF Symbol on iOS, Material Symbol on Android and web. */
export function Icon({ sf, md, size = 20, color, weight = 'regular', style }: IconProps) {
  return (
    <SymbolView
      name={{ ios: sf, android: md, web: md }}
      size={size}
      tintColor={color}
      weight={weight}
      resizeMode="scaleAspectFit"
      style={[{ width: size, height: size }, style]}
    />
  );
}
