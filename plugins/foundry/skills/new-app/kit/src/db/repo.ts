import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyChange } from './events';

/**
 * Every read and write of the user database goes through here. Reads are
 * synchronous (screens render from them directly); every write calls
 * `notifyChange` with the tables it touched, so live hooks re-run.
 */

export function getSettingValues(db: SQLiteDatabase): Record<string, string> {
  return Object.fromEntries(db.getAllSync<{ key: string; value: string }>('SELECT key, value FROM settings').map((r) => [r.key, r.value]));
}

export function setSettingValue(db: SQLiteDatabase, key: string, value: string) {
  db.runSync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value]);
  notifyChange('settings');
}
