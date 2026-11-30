/**
 * db/index.ts — the Database facade.
 *
 * One thin interface (run / all / get / transaction) backed by expo-sqlite,
 * which itself runs natively on Android/iOS and on WASM on the web. Because the
 * adapter API is identical everywhere, the same repositories and migrations run
 * on every device.
 */

import * as SQLite from 'expo-sqlite';
import { MIGRATIONS, SCHEMA_VERSION } from './schema';

export type SqlValue = string | number | null;
export type SqlParams = SqlValue[];

export interface RunResult {
  lastInsertRowId: number;
  changes: number;
}

/** Params may be passed as an array or as varargs, mirroring expo-sqlite. */
type ParamsArg = SqlParams | SqlValue[];

export interface Database {
  run(sql: string, ...params: SqlValue[] | [SqlParams]): Promise<RunResult>;
  all<T = Record<string, unknown>>(sql: string, ...params: SqlValue[] | [SqlParams]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, ...params: SqlValue[] | [SqlParams]): Promise<T | null>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T>;
}

function normalise(args: (SqlValue | SqlParams)[]): SqlParams {
  if (args.length === 0) return [];
  if (args.length === 1 && Array.isArray(args[0])) return args[0] as SqlParams;
  return args as SqlValue[];
}

const DB_NAME = 'arro-pos.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;
let migrationsDone: Promise<void> | null = null;

async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  return db;
}

function getRaw(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) dbPromise = openDatabase();
  return dbPromise;
}

async function currentVersion(db: SQLite.SQLiteDatabase): Promise<number> {
  await db.execAsync('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);');
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', 'schema_version');
  return row ? Number(row.value) : 0;
}

export async function runMigrations(): Promise<void> {
  if (migrationsDone) return migrationsDone;
  migrationsDone = (async () => {
    const raw = await getRaw();
    const from = await currentVersion(raw);
    if (from >= SCHEMA_VERSION) return;
    for (const migration of MIGRATIONS) {
      if (migration.version <= from) continue;
      for (const statement of migration.statements) {
        await raw.execAsync(statement);
      }
    }
    await raw.runAsync(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      'schema_version',
      String(SCHEMA_VERSION),
    );
  })();
  return migrationsDone;
}

class SqliteDatabase implements Database {
  constructor(private readonly raw: SQLite.SQLiteDatabase) {}

  async run(sql: string, ...params: SqlValue[] | [SqlParams]): Promise<RunResult> {
    const result = await this.raw.runAsync(sql, normalise(params as (SqlValue | SqlParams)[]));
    return { lastInsertRowId: result.lastInsertRowId ?? 0, changes: result.changes ?? 0 };
  }

  async all<T = Record<string, unknown>>(sql: string, ...params: SqlValue[] | [SqlParams]): Promise<T[]> {
    return this.raw.getAllAsync<T>(sql, normalise(params as (SqlValue | SqlParams)[]));
  }

  async get<T = Record<string, unknown>>(sql: string, ...params: SqlValue[] | [SqlParams]): Promise<T | null> {
    const row = await this.raw.getFirstAsync<T>(sql, normalise(params as (SqlValue | SqlParams)[]));
    return row ?? null;
  }

  async exec(sql: string): Promise<void> {
    await this.raw.execAsync(sql);
  }

  /** Runs `fn` inside BEGIN/COMMIT; nested calls reuse the outer transaction. */
  async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
    let result!: T;
    await this.raw.withTransactionAsync(async () => {
      result = await fn(this);
    });
    return result;
  }
}

let databasePromise: Promise<Database> | null = null;

export function getDatabase(): Promise<Database> {
  if (!databasePromise) {
    databasePromise = (async () => {
      await runMigrations();
      const raw = await getRaw();
      return new SqliteDatabase(raw);
    })();
  }
  return databasePromise;
}

/** Test/debug helper: wipe local data (used by "Reset sample data"). */
export async function resetDatabase(): Promise<void> {
  const raw = await getRaw();
  const tables = await raw.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'product_fts%'",
  );
  await raw.execAsync('PRAGMA foreign_keys = OFF;');
  for (const t of tables) {
    if (t.name === 'meta') continue;
    await raw.execAsync(`DELETE FROM "${t.name}";`);
  }
  await raw.execAsync('PRAGMA foreign_keys = ON;');
  migrationsDone = null;
  databasePromise = null;
}
