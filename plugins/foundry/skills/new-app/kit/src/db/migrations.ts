import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * The user's data. Versioned schema migrations: each entry upgrades from
 * version i to i+1, and `PRAGMA user_version` records how many have run.
 *
 * Never edit a shipped migration: append a new one. Work Ethic's fresh installs
 * broke when its baseline drifted, so v1 stays frozen and every step runs in
 * one transaction with its version bump. Add an upgrade test for each new step
 * (see db/__tests__/repo.test.ts).
 */
export const MIGRATIONS: string[] = [
  // v1: initial schema
  `
  CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export async function migrate(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.execAsync(MIGRATIONS[version]);
      await tx.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
    version++;
  }
}
