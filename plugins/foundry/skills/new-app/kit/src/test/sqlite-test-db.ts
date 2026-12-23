/**
 * Runs the real migrations and repository SQL against Node's built-in SQLite
 * through a minimal adapter with the expo-sqlite methods the app uses.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { DatabaseSync } from 'node:sqlite';


type Params = unknown[];
const norm = (p: Params) => (p.length === 1 && Array.isArray(p[0]) ? (p[0] as unknown[]) : p) as never[];

export function openTestDb() {
  const d = new DatabaseSync(':memory:');
  const db = {
    getAllSync: (sql: string, ...p: Params) => d.prepare(sql).all(...norm(p)).map((r) => ({ ...r })),
    getFirstSync: (sql: string, ...p: Params) => {
      const r = d.prepare(sql).get(...norm(p));
      return r ? { ...r } : null;
    },
    runSync: (sql: string, ...p: Params) => {
      const r = d.prepare(sql).run(...norm(p));
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    withTransactionSync: (fn: () => void) => {
      d.exec('BEGIN');
      try {
        fn();
        d.exec('COMMIT');
      } catch (e) {
        d.exec('ROLLBACK');
        throw e;
      }
    },
    execAsync: async (sql: string) => d.exec(sql),
    getFirstAsync: async (sql: string) => ({ ...d.prepare(sql).get() }),
    withExclusiveTransactionAsync: async (fn: (tx: { execAsync: (s: string) => Promise<void> }) => Promise<void>) => {
      d.exec('BEGIN');
      await fn({ execAsync: async (s: string) => void d.exec(s) });
      d.exec('COMMIT');
    },
  };
  return db as unknown as SQLiteDatabase;
}

