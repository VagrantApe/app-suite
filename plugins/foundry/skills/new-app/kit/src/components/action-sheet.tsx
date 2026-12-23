import { useEffect, useState, useSyncExternalStore } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { haptics } from '@/services/haptics';
import { motion, radius, spacing, useColors } from '@/theme';

import { GlassSurface } from './glass-surface';
import { Icon, type IconProps } from './icon';
import { PressableScale } from './pressable-scale';
import { Txt } from './text';

export interface SheetButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
  /** Menu rows: an icon in a tinted well. */
  icon?: Pick<IconProps, 'sf' | 'md'>;
  /** Picker rows: marks the current choice. */
  selected?: boolean;
}

interface SheetRequest {
  id: number;
  title: string;
  message?: string;
  buttons: SheetButton[];
}

/** Pending sheets, oldest first. A module-level store, so screens can call `Sheet` before the host has mounted. */
let queue: SheetRequest[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function setQueue(next: SheetRequest[]) {
  queue = next;
  for (const l of listeners) l();
}

function present(r: Omit<SheetRequest, 'id'>) {
  setQueue([...queue, { ...r, id: nextId++ }]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The app's replacement for every system alert, action sheet, menu and picker:
 * a floating card that slides up from the bottom. Never use `Alert.alert`.
 *
 * - `Sheet.alert(title, message?, buttons?)`: same call shape as `Alert.alert`;
 *   with no buttons it shows one accent "OK".
 * - `Sheet.menu(title, items)`: a list of actions (give them icons) or choices
 *   (mark the current one `selected`). Adds Cancel for you.
 */
export const Sheet = {
  alert(title: string, message?: string, buttons?: SheetButton[]) {
    present({ title, message, buttons: buttons?.length ? buttons : [{ text: 'OK', style: 'cancel' }] });
  },
  menu(title: string, items: SheetButton[], message?: string) {
    present({ title, message, buttons: [...items, { text: 'Cancel', style: 'cancel' }] });
  },
};

/** Far enough below the screen that the sheet starts and ends out of sight. */
const OFFSCREEN = 640;
const DISMISS_DISTANCE = 80;
const DISMISS_VELOCITY = 800;

/** Mounted once at the root. Presents sheets one at a time, above any screen or modal. */
export function SheetHost() {
  const current = useSyncExternalStore(subscribe, () => queue[0], () => undefined);
  if (!current) return null;
  // Keyed so each request gets a fresh slide-in.
  return <SheetCard key={current.id} request={current} onDone={() => setQueue(queue.slice(1))} />;
}

function SheetCard({ request, onDone }: { request: SheetRequest; onDone: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  // 0 = resting in place; OFFSCREEN = gone. The backdrop follows it.
  const offset = useSharedValue(OFFSCREEN);
  // Set while sliding away, so a double tap can't run two actions.
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    offset.set(reduceMotion ? withTiming(0, { duration: motion.fast }) : withSpring(0, motion.spring.arrive));
  }, [offset, reduceMotion]);

  const actions = request.buttons.filter((b) => b.style !== 'cancel');
  const cancelButton = request.buttons.find((b) => b.style === 'cancel');

  /** Slides the sheet away, then runs the chosen action (which may open the next sheet). */
  const close = (then?: () => void) => {
    if (closing) return;
    setClosing(true);
    const finish = () => {
      onDone();
      then?.();
    };
    offset.set(
      withTiming(OFFSCREEN, { duration: motion.base }, (finished) => {
        if (finished) scheduleOnRN(finish);
      }),
    );
  };

  /** Backdrop, drag-down and Android back all count as the cancel button. */
  const cancel = () => close(cancelButton?.onPress);

  const drag = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((e) => {
      // Follows the finger down; resists going up past where it rests.
      offset.set(Math.max(e.translationY, e.translationY * 0.15));
    })
    .onEnd((e) => {
      if (e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) scheduleOnRN(cancel);
      else offset.set(withSpring(0, motion.spring.snappy));
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: interpolate(offset.value, [0, OFFSCREEN * 0.6], [1, 0], 'clamp') }));

  const menuStyle = actions.some((b) => b.icon || b.selected !== undefined);

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={cancel}>
      {/* A Modal is its own window on Android, outside the app's gesture root. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close" onPress={cancel} />
        </Animated.View>

        <GestureDetector gesture={drag}>
          <Animated.View
            accessibilityViewIsModal
            style={[{ position: 'absolute', left: spacing.sm, right: spacing.sm, bottom: insets.bottom + spacing.sm, gap: spacing.sm }, sheetStyle]}>
            <GlassSurface style={{ borderRadius: radius.xl, padding: spacing.sm, gap: spacing.xs, overflow: 'hidden' }}>
              <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: c.border, marginTop: spacing.xs }} />
              <View style={{ gap: spacing.xs, paddingHorizontal: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.sm }}>
                <Txt variant="title" numberOfLines={2} accessibilityRole="header">
                  {request.title}
                </Txt>
                {!!request.message && (
                  <Txt variant="callout" tone="secondary" style={{ lineHeight: 21 }}>
                    {request.message}
                  </Txt>
                )}
              </View>

              {actions.map((b, i) =>
                menuStyle ? (
                  <MenuRow key={`${b.text}-${i}`} button={b} onPress={() => close(b.onPress)} />
                ) : (
                  <ActionButton key={`${b.text}-${i}`} button={b} onPress={() => close(b.onPress)} />
                ),
              )}

              {/* A notice (no actions) gets one accent button inside the card. */}
              {cancelButton && actions.length === 0 && (
                <ActionButton button={cancelButton} primary onPress={() => close(cancelButton.onPress)} />
              )}
            </GlassSurface>

            {cancelButton && actions.length > 0 && (
              <GlassSurface style={{ borderRadius: radius.xl, overflow: 'hidden' }}>
                <PressableScale
                  scaleTo={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={cancelButton.text}
                  onPress={() => close(cancelButton.onPress)}
                  style={{ minHeight: 56, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt variant="headline" tone="secondary" style={{ fontSize: 17 }}>
                    {cancelButton.text}
                  </Txt>
                </PressableScale>
              </GlassSurface>
            )}
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** A confirmation choice: full-width, destructive ones in red. */
function ActionButton({ button, primary, onPress }: { button: SheetButton; primary?: boolean; onPress: () => void }) {
  const c = useColors();
  const destructive = button.style === 'destructive';
  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={button.text}
      onPress={() => {
        if (destructive) haptics.warn();
        else haptics.select();
        onPress();
      }}
      style={{
        minHeight: 54,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: primary ? c.accent : destructive ? c.dangerSoft : c.surfaceRaised,
      }}>
      <Txt variant="headline" style={{ fontSize: 17, color: primary ? c.onAccent : destructive ? c.danger : c.text }}>
        {button.text}
      </Txt>
    </PressableScale>
  );
}

/** A menu or picker row: icon in a tinted well, label, and a check on the current choice. */
function MenuRow({ button, onPress }: { button: SheetButton; onPress: () => void }) {
  const c = useColors();
  const destructive = button.style === 'destructive';
  const tint = destructive ? c.danger : c.accent;
  return (
    <PressableScale
      scaleTo={0.98}
      accessibilityRole={button.selected !== undefined ? 'radio' : 'button'}
      accessibilityState={button.selected !== undefined ? { selected: button.selected } : undefined}
      accessibilityLabel={button.text}
      onPress={() => {
        if (destructive) haptics.warn();
        else haptics.select();
        onPress();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.row,
        minHeight: 54,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: button.selected ? c.accentSoft : 'transparent',
      }}>
      {button.icon && (
        <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: `${tint}22` }}>
          <Icon {...button.icon} size={18} color={tint} weight="semibold" />
        </View>
      )}
      <Txt variant="body" style={{ flex: 1, fontWeight: '600', color: destructive ? c.danger : c.text }}>
        {button.text}
      </Txt>
      {button.selected && <Icon sf="checkmark" md="check" size={16} color={c.accent} weight="bold" />}
    </PressableScale>
  );
}
