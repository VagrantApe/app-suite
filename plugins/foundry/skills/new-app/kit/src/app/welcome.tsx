import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ProBadge } from '@/components/card';
import { Icon } from '@/components/icon';
import { Txt } from '@/components/text';
import { useSettings } from '@/db/hooks';
import { TOUR } from '@/lib/tour';
import { haptics } from '@/services/haptics';
import { radius, spacing, useColors } from '@/theme';

/** First-run tour (copy in lib/tour.ts); also reachable from Settings. */
export default function Welcome() {
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [settings, update] = useSettings();
  const pager = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const last = page === TOUR.length - 1;
  const gutter = spacing.lg;

  // Shown once: closing the app halfway through doesn't bring it back.
  useEffect(() => {
    if (!settings.onboarded) update('onboarded', true);
  }, [settings.onboarded, update]);

  const goTo = (i: number) => {
    pager.current?.scrollTo({ x: i * width, animated: true });
    setPage(i);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: gutter, height: 36 }}>
        <Txt variant="mono" tone="tertiary">
          {String(page + 1).padStart(2, '0')} / {String(TOUR.length).padStart(2, '0')}
        </Txt>
        {!last && (
          <Pressable accessibilityRole="button" accessibilityLabel="Skip the tour" hitSlop={12} onPress={() => router.back()}>
            <Txt variant="headline" tone="secondary">
              Skip
            </Txt>
          </Pressable>
        )}
      </View>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / width);
          if (i !== page) haptics.select();
          setPage(i);
        }}
        style={{ flex: 1 }}>
        {TOUR.map((p) => (
          <ScrollView key={p.id} style={{ width }} contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: spacing.md, gap: spacing.lg }} showsVerticalScrollIndicator={false}>
            {/* Illustration plate: an icon on a glow. Swap for drawings made from the app's own pieces when there's time. */}
            <View
              style={{
                height: 220,
                borderRadius: radius.xl,
                borderCurve: 'continuous',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: c.surface,
                borderWidth: 1,
                borderColor: c.separator,
                experimental_backgroundImage: `radial-gradient(circle at 50% 45%, ${c.accent}33 0%, transparent 65%)`,
              }}>
              <Icon sf={p.sf as never} md={p.md as never} size={72} color={c.accent} weight="semibold" />
            </View>
            <View style={{ gap: spacing.sm }}>
              <Txt variant="overline" tone="accent">
                {p.overline}
              </Txt>
              <Txt variant="display">{p.title}</Txt>
              <Txt variant="body" tone="secondary" style={{ lineHeight: 23 }}>
                {p.body}
              </Txt>
            </View>
            <View style={{ gap: spacing.row }}>
              {p.points.map((pt) => (
                <View key={pt.text} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.row }}>
                  <Icon sf="checkmark" md="check" size={14} color={c.success} weight="bold" />
                  <Txt variant="callout" style={{ flex: 1 }}>
                    {pt.text}
                  </Txt>
                  {pt.pro && <ProBadge />}
                </View>
              ))}
            </View>
          </ScrollView>
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: gutter, gap: spacing.md, paddingTop: spacing.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {TOUR.map((p, i) => (
            <View key={p.id} style={{ width: i === page ? 22 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? c.accent : c.border }} />
          ))}
        </View>
        {last ? (
          <Button
            title="Get started"
            size="lg"
            onPress={() => {
              haptics.success();
              router.back();
            }}
          />
        ) : (
          <Button title="Next" size="lg" onPress={() => goTo(page + 1)} />
        )}
      </View>
    </View>
  );
}
