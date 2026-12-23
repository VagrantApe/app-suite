import { useRouter, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ScrollView, View } from 'react-native';
import RevenueCatUI from 'react-native-purchases-ui';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Sheet } from '@/components/action-sheet';
import { Button, IconButton } from '@/components/button';
import { Icon } from '@/components/icon';
import { Txt } from '@/components/text';
import { PRO_NAME } from '@/constants/app';
import { PRIVACY_URL, TERMS_URL } from '@/constants/links';
import { useSettings } from '@/db/hooks';
import { PRO_FEATURES, type Feature } from '@/lib/gating';
import { SIMULATE_PRO_ALLOWED, usePro } from '@/providers/pro-provider';
import { haptics } from '@/services/haptics';
import { radius, spacing, useColors } from '@/theme';

// TODO(app): a headline per Pro feature, and the free/Pro sentence in AppPaywall.
/** Headline per feature, so the paywall opens on the reason the person tapped. Open with `/paywall?reason=<feature>`. */
const HEADLINES: Partial<Record<Feature, string>> = {
  example: 'The headline for this feature',
};

export default function PaywallScreen() {
  const pro = usePro();
  if (pro.storeAvailable && !pro.isPro) return <StorePaywall />;
  return <AppPaywall />;
}

/** RevenueCat's paywall (designed in the RevenueCat dashboard): localized prices, terms and restore. */
function StorePaywall() {
  const router = useRouter();
  const { applyCustomerInfo } = usePro();
  return (
    <RevenueCatUI.Paywall
      style={{ flex: 1 }}
      options={{ displayCloseButton: true }}
      onPurchaseCompleted={({ customerInfo }) => {
        applyCustomerInfo(customerInfo);
        haptics.success();
        router.back();
      }}
      onRestoreCompleted={({ customerInfo }) => {
        applyCustomerInfo(customerInfo);
        router.back();
      }}
      onPurchaseError={({ error }) => Sheet.alert('Purchase failed', error.message)}
      onRestoreError={({ error }) => Sheet.alert('Restore failed', error.message)}
      onDismiss={() => router.back()}
    />
  );
}

/**
 * The app's own paywall: shown to Pro users, and when the build has no
 * RevenueCat key. Explains Pro; until purchases are live it can unlock Pro
 * for testing.
 */
function AppPaywall() {
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { isPro } = usePro();
  const [, setSetting] = useSettings();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const headline = HEADLINES[reason as Feature] ?? PRO_NAME;
  const ordered = [...PRO_FEATURES].sort((a, b) => Number(b.id === reason) - Number(a.id === reason));

  const unlock = () => {
    if (!SIMULATE_PRO_ALLOWED) {
      Sheet.alert('Purchases aren’t available', 'This copy of the app has no store connection. Everything free keeps working.');
      return;
    }
    Sheet.alert('Purchases aren’t live yet', 'This test build can unlock Pro for you so you can try everything.', [
      {
        text: 'Unlock for testing',
        onPress: () => {
          setSetting('simulatePro', true);
          haptics.success();
          router.back();
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', top: -200, left: -100, right: -100, height: 520, experimental_backgroundImage: `radial-gradient(circle at 50% 55%, ${c.accent}45 0%, transparent 62%)` }}
      />
      <View style={{ alignItems: 'flex-end', paddingTop: process.env.EXPO_OS === 'ios' ? spacing.md : insets.top + spacing.sm, paddingHorizontal: spacing.sm }}>
        <IconButton icon={{ sf: 'xmark', md: 'close' }} label="Close" onPress={() => router.back()} tint={c.textSecondary} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl }}>
        <Animated.View entering={FadeInDown.springify().damping(18)} style={{ gap: spacing.sm }}>
          <Txt variant="overline" tone="accent">
            {PRO_NAME}
          </Txt>
          <Txt variant="hero">{headline}</Txt>
          <Txt variant="callout" tone="secondary" style={{ lineHeight: 22 }}>
            What stays free, and what Pro adds, in one or two sentences.
          </Txt>
        </Animated.View>
        <View style={{ gap: spacing.sm }}>
          {ordered.map((f, i) => (
            <Animated.View
              key={f.id}
              entering={FadeInDown.delay(80 + i * 60).springify().damping(18)}
              style={{
                flexDirection: 'row',
                gap: spacing.md,
                padding: spacing.md,
                borderRadius: radius.lg,
                borderCurve: 'continuous',
                backgroundColor: f.id === reason ? c.accentSoft : c.surface,
                borderWidth: 1,
                borderColor: f.id === reason ? `${c.accent}66` : c.separator,
              }}>
              <Icon sf={f.sf as never} md={f.md as never} size={22} color={c.accent} weight="semibold" />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="headline">{f.title}</Txt>
                <Txt variant="subhead" tone="secondary" style={{ lineHeight: 20 }}>
                  {f.detail}
                </Txt>
              </View>
            </Animated.View>
          ))}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.md, gap: spacing.sm }}>
        {isPro ? <Button title={`You have ${PRO_NAME}`} variant="tinted" size="lg" onPress={() => router.back()} /> : <Button title="Unlock Pro" size="lg" onPress={unlock} />}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.lg }}>
          <Button title="Terms" variant="plain" size="sm" onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)} />
          <Button title="Privacy" variant="plain" size="sm" onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)} />
        </View>
      </View>
    </View>
  );
}
