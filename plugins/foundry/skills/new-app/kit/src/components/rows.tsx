import type { ReactNode } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { radius, spacing, useColors } from '@/theme';

import { Icon, type IconProps } from './icon';
import { Txt } from './text';

/** A titled group of rows on a raised card, like a settings section. */
export function Group({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: spacing.sm }}>
      {title && (
        <Txt variant="overline" tone="tertiary" style={{ paddingHorizontal: spacing.xs }}>
          {title}
        </Txt>
      )}
      <View
        style={{
          backgroundColor: c.surface,
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          borderWidth: 1,
          borderColor: c.separator,
          overflow: 'hidden',
        }}>
        {children}
      </View>
      {footer && (
        <Txt variant="footnote" tone="tertiary" style={{ paddingHorizontal: spacing.xs, lineHeight: 18 }}>
          {footer}
        </Txt>
      )}
    </View>
  );
}

export function Row({
  title,
  subtitle,
  value,
  icon,
  iconColor,
  onPress,
  chevron = !!onPress,
  toggle,
  onToggle,
  destructive,
  first,
  right,
}: {
  title: string;
  subtitle?: string;
  value?: string;
  icon?: Pick<IconProps, 'sf' | 'md'>;
  iconColor?: string;
  onPress?: () => void;
  chevron?: boolean;
  toggle?: boolean;
  onToggle?: (v: boolean) => void;
  destructive?: boolean;
  first?: boolean;
  right?: ReactNode;
}) {
  const c = useColors();
  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.row,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.row,
        minHeight: 52,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: c.separator,
      }}>
      {icon && (
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 9,
            borderCurve: 'continuous',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: `${iconColor ?? c.accent}22`,
          }}>
          <Icon {...icon} color={iconColor ?? c.accent} size={17} weight="semibold" />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt variant="body" style={{ color: destructive ? c.danger : c.text }}>
          {title}
        </Txt>
        {subtitle && (
          <Txt variant="footnote" tone="secondary">
            {subtitle}
          </Txt>
        )}
      </View>
      {value !== undefined && (
        <Txt variant="callout" tone="secondary" selectable>
          {value}
        </Txt>
      )}
      {right}
      {toggle !== undefined && (
        <Switch
          value={toggle}
          onValueChange={(v) => {
            haptics.select();
            onToggle?.(v);
          }}
          trackColor={{ true: c.accent, false: c.border }}
          thumbColor={process.env.EXPO_OS === 'android' ? c.text : undefined}
        />
      )}
      {chevron && <Icon sf="chevron.right" md="chevron_right" size={14} color={c.textTertiary} weight="semibold" />}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ backgroundColor: pressed ? c.surfaceRaised : 'transparent' })}>
      {content}
    </Pressable>
  );
}

/** Friendly empty or error state with an optional action. */
export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: Pick<IconProps, 'sf' | 'md'>;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: c.accentSoft,
          boxShadow: `0 0 40px ${c.accent}33`,
        }}>
        <Icon {...icon} size={32} color={c.accent} weight="semibold" />
      </View>
      <View style={{ gap: spacing.xs, alignItems: 'center' }}>
        <Txt variant="title" style={{ textAlign: 'center' }}>
          {title}
        </Txt>
        {message && (
          <Txt variant="callout" tone="secondary" style={{ textAlign: 'center', lineHeight: 21 }}>
            {message}
          </Txt>
        )}
      </View>
      {action}
    </View>
  );
}

