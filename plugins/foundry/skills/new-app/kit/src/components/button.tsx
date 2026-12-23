import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { haptics } from '@/services/haptics';
import { radius, shadows, spacing, useColors } from '@/theme';

import { Icon, type IconProps } from './icon';
import { PressableScale } from './pressable-scale';
import { Txt } from './text';

type Variant = 'primary' | 'tinted' | 'plain' | 'destructive';
type Size = 'sm' | 'md' | 'lg';

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: Pick<IconProps, 'sf' | 'md'>;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const bg = { primary: c.accent, tinted: c.surfaceRaised, plain: 'transparent', destructive: c.dangerSoft }[variant];
  const fg = { primary: c.onAccent, tinted: c.text, plain: c.accent, destructive: c.danger }[variant];
  const pad = {
    sm: { paddingVertical: spacing.xs + 2, paddingHorizontal: spacing.row },
    md: { paddingVertical: spacing.row, paddingHorizontal: spacing.md },
    lg: { paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  }[size];
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        haptics.tap();
        onPress?.();
      }}
      style={[
        {
          backgroundColor: bg,
          borderRadius: radius.full,
          borderWidth: variant === 'tinted' ? 1 : 0,
          borderColor: c.border,
          borderCurve: 'continuous',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: disabled ? 0.45 : 1,
          minHeight: size === 'lg' ? 54 : size === 'md' ? 46 : 34,
          // The one primary action per screen glows like a lamp.
          boxShadow: variant === 'primary' && !disabled ? shadows.glow(c.accent) : undefined,
          ...pad,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Icon {...icon} color={fg} size={size === 'sm' ? 15 : 18} weight="semibold" />}
          <Txt variant="headline" style={{ color: fg, fontWeight: '700', fontSize: size === 'sm' ? 13 : 16 }}>
            {title}
          </Txt>
        </>
      )}
    </PressableScale>
  );
}

/** Round icon button for floating map chrome and headers. */
export function IconButton({
  icon,
  label,
  onPress,
  active,
  size = 46,
  tint,
}: {
  icon: Pick<IconProps, 'sf' | 'md'>;
  label: string;
  onPress: () => void;
  active?: boolean;
  size?: number;
  tint?: string;
}) {
  const c = useColors();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      hitSlop={6}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? c.accent : 'transparent',
      }}>
      <Icon {...icon} color={tint ?? (active ? c.onAccent : c.text)} size={size * 0.44} weight="semibold" />
    </PressableScale>
  );
}

/** Compact text or icon button for navigation headers. */
export function HeaderButton({ title, icon, onPress, disabled }: { title: string; icon?: Pick<IconProps, 'sf' | 'md'>; onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      hitSlop={10}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: disabled ? 0.35 : pressed ? 0.6 : 1, paddingHorizontal: spacing.xs })}>
      {icon ? (
        <Icon {...icon} color={c.accent} size={22} weight="semibold" />
      ) : (
        <View>
          <Txt variant="body" style={{ color: c.accent, fontWeight: '600' }}>
            {title}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}
