import { useRouter, Stack } from 'expo-router';
import { useState } from 'react';

import { Sheet } from '@/components/action-sheet';
import { Button, HeaderButton } from '@/components/button';
import { Card } from '@/components/card';
import { RatingMoment } from '@/components/rating-moment';
import { EmptyState } from '@/components/rows';
import { Screen } from '@/components/screen';
import { Txt } from '@/components/text';
import { APP_NAME } from '@/constants/app';

// TODO(app): replace this starter screen with the app's main screen.
export default function Home() {
  const router = useRouter();
  const [sort, setSort] = useState<'newest' | 'name'>('newest');

  // Menus and pickers are Sheet.menu, never a native menu or picker.
  const openMenu = () =>
    Sheet.menu('Sort by', [
      { text: 'Newest first', selected: sort === 'newest', onPress: () => setSort('newest') },
      { text: 'Name', selected: sort === 'name', onPress: () => setSort('name') },
    ]);

  return (
    <Screen>
      {/* Asks for a store rating after a win; see lib/rating.ts. Keep it on calm screens only. */}
      <RatingMoment />
      <Stack.Screen
        options={{
          title: APP_NAME,
          headerLargeTitle: process.env.EXPO_OS === 'ios',
          headerRight: () => <HeaderButton title="Sort" icon={{ sf: 'arrow.up.arrow.down', md: 'sort' }} onPress={openMenu} />,
        }}
      />
      <Card glow onPress={() => router.push('/paywall')} accessibilityLabel="See Pro">
        <Txt variant="overline" tone="accent">
          Starter
        </Txt>
        <Txt variant="title">The one hero card</Txt>
        <Txt variant="subhead" tone="secondary">
          One glowing card and one primary button per screen, at most.
        </Txt>
      </Card>
      <EmptyState
        icon={{ sf: 'tray', md: 'inbox' }}
        title="Nothing here yet"
        message="Say what will show up here and how to add the first one."
        action={
          <Button
            title="Add the first one"
            icon={{ sf: 'plus', md: 'add' }}
            onPress={() => Sheet.alert('Not built yet', 'This starter button shows how notices look.')}
          />
        }
      />
    </Screen>
  );
}
