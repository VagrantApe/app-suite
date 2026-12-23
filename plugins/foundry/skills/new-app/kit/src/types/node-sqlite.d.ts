// Minimal typings for Node's built-in SQLite, used only by repository tests.
declare module 'node:sqlite' {
  interface StatementSync {
    all(...params: never[]): Record<string, unknown>[];
    get(...params: never[]): Record<string, unknown> | undefined;
    run(...params: never[]): { lastInsertRowid: number | bigint; changes: number | bigint };
  }
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
  }
}
