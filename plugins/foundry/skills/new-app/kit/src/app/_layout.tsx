import { DarkTheme, Stack, ThemeProvider, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { Suspense, useEffect, useMemo } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SheetHost } from '@/components/action-sheet';
import { useSettings } from '@/db/hooks';
import { migrate } from '@/db/migrations';
import { ProProvider } from '@/providers/pro-provider';
import { palette, useColors } from '@/theme';

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 250 });

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: palette.background }}>
      <Suspense fallback={null}>
        <SQLiteProvider databaseName="boilerplate.db" onInit={migrate} useSuspense>
          <ProProvider>
            <App />
          </ProProvider>
        </SQLiteProvider>
      </Suspense>
    </GestureHandlerRootView>
  );
}

function App() {
  const router = useRouter();
  const c = useColors();
  const [settings] = useSettings();

  useEffect(() => {
    void SplashScreen.hideAsync();
    // First launch: the welcome tour, once. It marks itself seen when it opens.
    if (!settings.onboarded) router.push('/welcome');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navTheme = useMemo(
    () => ({ ...DarkTheme, colors: { ...DarkTheme.colors, primary: c.accent, background: c.background, card: c.background, text: c.text, border: c.separator } }),
    [c],
  );

  const header = {
    headerStyle: process.env.EXPO_OS === 'android' ? { backgroundColor: c.background } : undefined,
    headerTintColor: c.accent,
    headerTitleStyle: { color: c.text },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal' as const,
    contentStyle: { backgroundColor: c.background },
  };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style="light" />
      <Stack screenOptions={header}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="welcome" options={{ presentation: 'fullScreenModal', headerShown: false, animation: 'fade', gestureEnabled: false }} />
      </Stack>
      {/* Every prompt, menu and picker in the app (Sheet.alert / Sheet.menu). */}
      <SheetHost />
    </ThemeProvider>
  );
}
