import Purchases, { LOG_LEVEL, type CustomerInfo } from 'react-native-purchases';

/** The single RevenueCat entitlement that unlocks Pro. */
export const PRO_ENTITLEMENT = 'pro';

function apiKey(): string | undefined {
  // EXPO_PUBLIC_ vars are inlined at build time; reference them statically.
  if (process.env.EXPO_OS === 'ios') return process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || undefined;
  if (process.env.EXPO_OS === 'android') return process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || undefined;
  return undefined;
}

/** True when this build has a RevenueCat key for the current platform. */
export const purchasesConfigured = apiKey() != null;

let configured = false;

/** Configures RevenueCat once. Returns false (free tier) when no key is set or setup fails. */
export function configurePurchases(): boolean {
  if (configured) return true;
  const key = apiKey();
  if (!key) return false;
  try {
    if (__DEV__) void Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey: key });
    configured = true;
  } catch (e) {
    console.warn('RevenueCat setup failed; continuing on the free tier.', e);
  }
  return configured;
}

export function hasPro(info: CustomerInfo | null | undefined): boolean {
  return info?.entitlements.active[PRO_ENTITLEMENT] != null;
}
