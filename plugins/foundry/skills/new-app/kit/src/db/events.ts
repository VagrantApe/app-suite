import { useSyncExternalStore } from 'react';

/** Tables whose changes screens can subscribe to. Add each new table here. */
export type Table = 'settings';

const versions: Record<Table, number> = { settings: 0 };
const listeners = new Set<() => void>();

/** Call after every write so live queries re-run. */
export function notifyChange(...tables: Table[]) {
  for (const t of tables) versions[t]++;
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A number that changes whenever any of the given tables is written. */
export function useTablesVersion(...tables: Table[]): number {
  return useSyncExternalStore(
    subscribe,
    () => tables.reduce((sum, t) => sum + versions[t], 0),
    () => 0,
  );
}
