/**
 * @jest-environment node
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { openTestDb } from '@/test/sqlite-test-db';

import { migrate, MIGRATIONS, SCHEMA_VERSION } from '../migrations';
import * as repo from '../repo';

// Runs the real migrations and repo SQL on Node's built-in SQLite.
describe('repository', () => {
  let db: SQLiteDatabase;
  beforeEach(async () => {
    db = openTestDb();
    await migrate(db);
  });

  it('migrates to the latest version, idempotently', async () => {
    await migrate(db);
    expect(db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version).toBe(SCHEMA_VERSION);
  });

  it('upgrades from every earlier version', async () => {
    for (let v = 1; v < MIGRATIONS.length; v++) {
      const old = openTestDb();
      for (let i = 0; i < v; i++) await old.execAsync(MIGRATIONS[i]);
      await old.execAsync(`PRAGMA user_version = ${v}`);
      await migrate(old);
      expect(old.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version).toBe(SCHEMA_VERSION);
    }
  });

  it('stores and overwrites settings', () => {
    repo.setSettingValue(db, 'onboarded', 'true');
    repo.setSettingValue(db, 'onboarded', 'false');
    expect(repo.getSettingValues(db)).toEqual({ onboarded: 'false' });
  });
});
