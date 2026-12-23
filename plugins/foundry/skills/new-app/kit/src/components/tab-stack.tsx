import { Stack } from 'expo-router';
import type { ReactNode } from 'react';

import { useColors } from '@/theme';

/** Shared native stack styling for every tab. */
export function TabStack({ children }: { children?: ReactNode }) {
  const c = useColors();
  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: process.env.EXPO_OS === 'ios',
        // iOS keeps the system header (custom backgrounds hide large titles on iOS 26+).
        headerStyle: process.env.EXPO_OS === 'android' ? { backgroundColor: c.background } : undefined,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerTintColor: c.accent,
        headerTitleStyle: { color: c.text },
        headerLargeTitleStyle: { color: c.text },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: c.background },
      }}>
      {children}
    </Stack>
  );
}
