import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import Purchases, { type CustomerInfo } from 'react-native-purchases';

import { useSettings } from '@/db/hooks';
import { PURCHASES_LIVE } from '@/lib/gating';
import { configurePurchases, hasPro } from '@/services/purchases';

export interface ProState {
  /** Whether Pro features are unlocked. */
  isPro: boolean;
  /** Whether RevenueCat is set up in this build (API key present). */
  storeAvailable: boolean;
  /** Re-reads the entitlement from RevenueCat. */
  refresh: () => Promise<void>;
  /** Restores earlier purchases. Resolves to whether Pro is now active. */
  restore: () => Promise<boolean>;
  /** Applies customer info returned by a purchase or paywall callback. */
  applyCustomerInfo: (info: CustomerInfo) => void;
}

/** Simulate Pro counts in development, and in any build until purchases are live. */
export const SIMULATE_PRO_ALLOWED = __DEV__ || !PURCHASES_LIVE;

const ProContext = createContext<ProState | null>(null);

export function ProProvider({ children }: { children: ReactNode }) {
  const [settings] = useSettings();
  const [entitled, setEntitled] = useState(false);
  const [storeAvailable] = useState(() => configurePurchases());

  useEffect(() => {
    if (!storeAvailable) return;
    let cancelled = false;
    const listener = (info: CustomerInfo) => {
      if (!cancelled) setEntitled(hasPro(info));
    };
    Purchases.getCustomerInfo()
      .then(listener)
      .catch((e) => console.warn('Could not read purchase status', e));
    Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      cancelled = true;
      Purchases.removeCustomerInfoUpdateListener(listener);
    };
  }, [storeAvailable]);

  const refresh = useCallback(async () => {
    if (!storeAvailable) return;
    setEntitled(hasPro(await Purchases.getCustomerInfo()));
  }, [storeAvailable]);

  const restore = useCallback(async () => {
    if (!storeAvailable) throw new Error('Purchases aren’t set up in this build.');
    const info = await Purchases.restorePurchases();
    const active = hasPro(info);
    setEntitled(active);
    return active;
  }, [storeAvailable]);

  const applyCustomerInfo = useCallback((info: CustomerInfo) => setEntitled(hasPro(info)), []);

  const value = useMemo<ProState>(
    () => ({
      isPro: entitled || (SIMULATE_PRO_ALLOWED && settings.simulatePro),
      storeAvailable,
      refresh,
      restore,
      applyCustomerInfo,
    }),
    [entitled, settings.simulatePro, storeAvailable, refresh, restore, applyCustomerInfo],
  );

  return <ProContext value={value}>{children}</ProContext>;
}

export function usePro(): ProState {
  const ctx = use(ProContext);
  if (!ctx) throw new Error('usePro must be used inside ProProvider');
  return ctx;
}
