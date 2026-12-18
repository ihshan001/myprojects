/**
 * Backup / restore tests.
 *
 * The point of these is data safety: a restore that fails halfway must not
 * leave the shop with an empty or half-filled database. The first test exists
 * because the original screen implementation cleared every table *before*
 * inserting, so one malformed row destroyed all data.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import type { Database, SqlValue } from '../.test-build/db/index.js';
import {
  BACKUP_TABLES,
  BackupValidationError,
  exportBackup,
  importBackup,
  validateBackup,
} from '../.test-build/db/backup.js';

/** In-memory expo-sqlite stand-in, matching the Database facade. */
function makeDatabase(): Database & { close: () => void } {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');
  const normalise = (args: unknown[]) => {
    if (args.length === 0) return [] as unknown[];
    if (args.length === 1 && Array.isArray(args[0])) return args[0] as unknown[];
    return args;
  };
  const db: Database = {
    async run(sql: string, ...args: SqlValue[]) {
      const info = raw.prepare(sql).run(...(normalise(args) as never[]));
      return { lastInsertRowId: Number(info.lastInsertRowid), changes: Number(info.changes) };
    },
    async all<T = Record<string, unknown>>(sql: string, ...args: SqlValue[]): Promise<T[]> {
      return raw.prepare(sql).all(...(normalise(args) as never[])) as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, ...args: SqlValue[]): Promise<T | null> {
      const row = raw.prepare(sql).get(...(normalise(args) as never[]));
      return (row ?? null) as T | null;
    },
    async exec(sql: string) {
      raw.exec(sql);
    },
    async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
      raw.exec('BEGIN');
      try {
        const result = await fn(db);
        raw.exec('COMMIT');
        return result;
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return Object.assign(db, { close: () => raw.close() });
}

async function freshDb(): Promise<Database & { close: () => void }> {
  const db = makeDatabase();
  for (const migration of MIGRATIONS) {
    for (const statement of migration.statements) await db.exec(statement);
  }
  return db;
}

const ts = '2026-11-30T10:00:00.000Z';

async function seedShop(db: Database) {
  await db.run(
    "INSERT INTO business (id, name, currency, created_at, updated_at) VALUES ('b1','My Shop','LKR',?,?)",
    [ts, ts],
  );
  await db.run(
    "INSERT INTO product (id, business_id, name, price_minor, created_at, updated_at) VALUES ('p1','b1','Rice',25000,?,?)",
    [ts, ts],
  );
}

test('export then import round-trips every table', async () => {
  const a = await freshDb();
  await seedShop(a);
  const payload = await exportBackup(a, ts);

  assert.equal(payload.format, 'arro-pos-backup');
  assert.equal(payload.version, 1);
  for (const table of BACKUP_TABLES) {
    assert.ok(Array.isArray(payload[table]), `${table} must be an array`);
  }

  const b = await freshDb();
  const result = await importBackup(b, JSON.parse(JSON.stringify(payload)));
  assert.equal(result.rows > 0, true);
  assert.equal((await b.get<{ n: number }>('SELECT COUNT(*) AS n FROM business'))?.n, 1);
  assert.equal((await b.get<{ n: number }>('SELECT COUNT(*) AS n FROM product'))?.n, 1);
  a.close(); b.close();
});

test('a malformed row is rejected before the database is wiped', async () => {
  const db = await freshDb();
  await seedShop(db);
  const payload = await exportBackup(db, ts);

  // Corrupt one row the way a truncated or hand-edited file would be.
  (payload.product as Record<string, unknown>[])[0].nonexistent_column = 'x';

  await assert.rejects(() => importBackup(db, payload), BackupValidationError);

  // Validation happens before any DELETE, so the shop's data is untouched.
  assert.equal((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM product'))?.n, 1);
  db.close();
});

test('a failed insert rolls back instead of leaving a half-restored shop', async () => {
  const db = await freshDb();
  await seedShop(db);
  const payload = await exportBackup(db, ts) as unknown as Record<string, unknown>;

  // Valid columns, but violates NOT NULL — only the database can catch this.
  (payload.product as Record<string, unknown>[])[0].name = null;

  await assert.rejects(() => importBackup(db, payload));

  // The wipe happened inside the transaction, so the original data is back.
  assert.equal((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM product'))?.n, 1);
  assert.equal((await db.get<{ name: string }>('SELECT name FROM product'))?.name, 'Rice');
  db.close();
});

test('files from another app, and newer versions, are refused', async () => {
  const db = await freshDb();
  await assert.rejects(() => validateBackup(db, { hello: 'world' }), BackupValidationError);
  await assert.rejects(
    () => validateBackup(db, { format: 'arro-pos-backup', version: 99 }),
    BackupValidationError,
  );
  await assert.rejects(() => validateBackup(db, null), BackupValidationError);
  db.close();
});

test('a backup that omits optional tables still restores', async () => {
  const db = await freshDb();
  await seedShop(db);
  const minimal = {
    format: 'arro-pos-backup',
    version: 1,
    exportedAt: ts,
    business: [{ id: 'b9', name: 'Corner Shop', currency: 'LKR', created_at: ts, updated_at: ts }],
  };
  await importBackup(db, minimal);
  assert.equal((await db.get<{ name: string }>('SELECT name FROM business'))?.name, 'Corner Shop');
  assert.equal((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM product'))?.n, 0);
  db.close();
});

test('a batch that fails midway leaves no imported rows behind', async () => {
  const db = await freshDb();
  await seedShop(db);

  // Simulates the CSV import loop: two good rows, then one that breaks.
  await assert.rejects(() =>
    db.transaction(async (tx) => {
      for (const name of ['Good A', 'Good B', 'BAD']) {
        if (name === 'BAD') throw new Error('bad row');
        await tx.run(
          "INSERT INTO product (id, business_id, name, price_minor, created_at, updated_at) VALUES (?,?,?,?,?,?)",
          [name, 'b1', name, 1000, ts, ts],
        );
      }
    }),
  );

  // Only the row seeded before the batch survives.
  assert.equal((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM product'))?.n, 1);
  db.close();
});
