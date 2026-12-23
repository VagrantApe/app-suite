import type { ReactNode } from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';

import { spacing, useColors } from '@/theme';

/** Scrollable screen body that respects the header and tab bar insets. */
export function Screen({ children, ...props }: ScrollViewProps & { children: ReactNode }) {
  const c = useColors();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xxl }}
      {...props}>
      {children}
    </ScrollView>
  );
}
