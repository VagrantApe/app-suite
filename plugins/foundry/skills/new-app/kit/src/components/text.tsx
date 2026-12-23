import { Text, type TextProps } from 'react-native';

import { type, useColors, type Palette, type TypeVariant } from '@/theme';

export type Tone = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'success' | 'danger' | 'onAccent';

const toneColor = (c: Palette, tone: Tone) =>
  ({
    primary: c.text,
    secondary: c.textSecondary,
    tertiary: c.textTertiary,
    accent: c.accent,
    success: c.success,
    danger: c.danger,
    onAccent: c.onAccent,
  })[tone];

export function Txt({
  variant = 'body',
  tone = 'primary',
  style,
  ...props
}: TextProps & { variant?: TypeVariant; tone?: Tone }) {
  const c = useColors();
  return <Text style={[type[variant], { color: toneColor(c, tone) }, style]} {...props} />;
}
