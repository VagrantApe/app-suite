import * as Linking from 'expo-linking';
import { useRouter, Stack } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';

import { Sheet } from '@/components/action-sheet';
import { Card } from '@/components/card';
import { Group, Row } from '@/components/rows';
import { Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { APP_NAME, PRO_NAME } from '@/constants/app';
import { PRIVACY_URL, TERMS_URL } from '@/constants/links';
import { useSettings } from '@/db/hooks';
import { SIMULATE_PRO_ALLOWED, usePro } from '@/providers/pro-provider';
import { storeListingUrl } from '@/services/rating';
import { spacing } from '@/theme';

export default function Settings() {
  const router = useRouter();
  const pro = usePro();
  const [settings, setSetting] = useSettings();
  const [restoring, setRestoring] = useState(false);
  const listingUrl = storeListingUrl();

  const restore = async () => {
    if (!pro.storeAvailable) {
      Sheet.alert('Purchases aren’t set up', 'This build has no store connection, so there’s nothing to restore.');
      return;
    }
    setRestoring(true);
    try {
      const active = await pro.restore();
      Sheet.alert(
        active ? 'Purchases restored' : 'Nothing to restore',
        active ? `${PRO_NAME} is active.` : `We couldn’t find ${PRO_NAME} for this store account.`,
      );
    } catch (e) {
      Sheet.alert('Restore failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Settings', headerLargeTitle: process.env.EXPO_OS === 'ios' }} />

      <Card glow onPress={() => router.push('/paywall')} accessibilityLabel={pro.isPro ? `${PRO_NAME}, unlocked` : `Get ${PRO_NAME}`}>
        <Txt variant="overline" tone="accent">
          {pro.isPro ? 'Unlocked' : 'Upgrade'}
        </Txt>
        <Txt variant="title">{pro.isPro ? PRO_NAME : `Get ${PRO_NAME}`}</Txt>
        {/* TODO(app): one line on what Pro adds. */}
        <Txt variant="subhead" tone="secondary">
          One line on what Pro adds.
        </Txt>
      </Card>

      <Group title="Purchases">
        <Row first title={restoring ? 'Restoring…' : 'Restore purchases'} icon={{ sf: 'arrow.clockwise', md: 'restore' }} onPress={restoring ? undefined : () => void restore()} />
      </Group>

      <Group title="About">
        <Row first title="Welcome tour" icon={{ sf: 'sparkles', md: 'auto_awesome' }} onPress={() => router.push('/welcome')} />
        {listingUrl && (
          <Row title={`Rate ${APP_NAME}`} icon={{ sf: 'star', md: 'star' }} onPress={() => void Linking.openURL(listingUrl).catch(() => {})} />
        )}
        <Row title="Privacy policy" icon={{ sf: 'hand.raised', md: 'privacy_tip' }} onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)} />
        <Row title="Terms of use" icon={{ sf: 'doc.text', md: 'description' }} onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)} />
      </Group>

      {SIMULATE_PRO_ALLOWED && (
        <Group title="Testing" footer="Unlocks Pro without a purchase. Hidden from release builds once purchases are live (PURCHASES_LIVE in lib/gating.ts).">
          <Row first title="Simulate Pro" toggle={settings.simulatePro} onToggle={(v) => setSetting('simulatePro', v)} />
        </Group>
      )}

      <View style={{ alignItems: 'center', paddingTop: spacing.sm }}>
        <Txt variant="caption" tone="tertiary">
          {APP_NAME} 1.0 · No ads · No account
        </Txt>
      </View>
    </Screen>
  );
}
