import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo } from 'react';

import { parseSettings, serializeSetting, type AppSettings } from '@/lib/settings';

import { useTablesVersion, type Table } from './events';
import * as repo from './repo';

export function useDb() {
  return useSQLiteContext();
}

/** A live query: re-runs whenever one of `tables` is written through the repo. */
export function useQuery<T>(tables: Table[], run: () => T, deps: unknown[]): T {
  const version = useTablesVersion(...tables);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(run, [version, ...deps]);
}

export function useSettings(): [AppSettings, <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void] {
  const db = useDb();
  const settings = useQuery(['settings'], () => parseSettings(repo.getSettingValues(db)), [db]);
  const update = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => repo.setSettingValue(db, key, serializeSetting(value)),
    [db],
  );
  return [settings, update];
}
