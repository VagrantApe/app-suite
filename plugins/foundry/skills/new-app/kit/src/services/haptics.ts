import * as Haptics from 'expo-haptics';

const enabled = process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android';

export const haptics = {
  tap() {
    if (enabled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  },
  bump() {
    if (enabled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  },
  select() {
    if (enabled) void Haptics.selectionAsync();
  },
  success() {
    if (enabled) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  },
  warn() {
    if (enabled) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  },
};
