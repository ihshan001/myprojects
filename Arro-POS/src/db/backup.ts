/**
 * Backup & restore as data operations, kept out of the screen so they can be
 * unit-tested against a real SQLite database.
 *
 * Restore is deliberately paranoid: the entire payload is validated *before*
 * anything is deleted, and the delete+insert runs in one transaction. An
 * interrupted or malformed restore therefore rolls back to the user's existing
 * data instead of leaving them with a half-empty database.
 */
import type { Database, SqlValue } from './index';

/** Order matters: parents before children, so a restore walks the tree down. */
export const BACKUP_TABLES = [
  'business',
  'category',
  'product',
  'customer',
  'sale',
  'sale_item',
  'payment',
  'stock_movement',
  'expense',
  'contact_payment',
  'supplier',
  'held_bill',
  'activity_log',
  'setting',
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];

export interface BackupFile {
  format: 'arro-pos-backup';
  version: number;
  exportedAt: string;
  [table: string]: unknown;
}

export const BACKUP_FORMAT = 'arro-pos-backup';
export const BACKUP_VERSION = 1;

/** Every table, as plain rows — the exact JSON the user saves to a file. */
export async function exportBackup(db: Database, exportedAt: string): Promise<BackupFile> {
  const payload: BackupFile = { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt };
  for (const table of BACKUP_TABLES) {
    payload[table] = await db.all(`SELECT * FROM ${table}`);
  }
  return payload;
}

export class BackupValidationError extends Error {}

/**
 * Checks a parsed backup file without touching the database.
 * Returns the rows per table, ready to insert.
 */
export async function validateBackup(
  db: Database,
  data: unknown,
): Promise<Record<BackupTable, Record<string, SqlValue>[]>> {
  if (!data || typeof data !== 'object') {
    throw new BackupValidationError('Backup file is not a JSON object');
  }
  const file = data as Record<string, unknown>;
  if (file.format !== BACKUP_FORMAT) {
    throw new BackupValidationError('Not an Arro POS backup file');
  }
  if (typeof file.version !== 'number' || file.version > BACKUP_VERSION) {
    throw new BackupValidationError(`Unsupported backup version: ${String(file.version)}`);
  }

  const rows = {} as Record<BackupTable, Record<string, SqlValue>[]>;
  for (const table of BACKUP_TABLES) {
    const value = file[table];
    if (value === undefined || value === null) {
      rows[table] = [];
      continue;
    }
    if (!Array.isArray(value)) {
      throw new BackupValidationError(`Table "${table}" is not an array`);
    }
    // Reject rows whose columns don't exist, otherwise the insert fails *after*
    // the wipe and the user loses everything.
    const columns = new Set(
      (await db.all<{ name: string }>(`PRAGMA table_info('${table}')`)).map((c) => c.name),
    );
    if (columns.size === 0) {
      throw new BackupValidationError(`Unknown table "${table}" in this backup`);
    }
    rows[table] = value.map((row) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw new BackupValidationError(`Table "${table}" contains a non-object row`);
      }
      const clean: Record<string, SqlValue> = {};
      for (const [k, v] of Object.entries(row as Record<string, unknown>)) {
        if (!columns.has(k)) {
          throw new BackupValidationError(`Table "${table}" has unknown column "${k}"`);
        }
        if (v !== null && typeof v === 'object') {
          throw new BackupValidationError(`Column "${table}.${k}" has a nested value`);
        }
        clean[k] = v as SqlValue;
      }
      return clean;
    });
  }
  return rows;
}

/**
 * Replaces the database contents with a backup.
 *
 * The wipe and the re-insert run in ONE transaction on the same connection. If
 * any row is rejected, the whole restore is undone and the shop keeps the data
 * it had before — this is why the screen no longer calls resetDatabase(), which
 * dropped the connection (and committed) before a single row was validated.
 */
export async function importBackup(
  db: Database,
  data: unknown,
): Promise<{ tables: number; rows: number }> {
  // Validate first, while the existing data is still untouched.
  const rows = await validateBackup(db, data);

  let total = 0;
  await db.transaction(async (tx) => {
    for (const table of BACKUP_TABLES) {
      // Delete rather than drop/recreate: the schema, indexes and FTS virtual
      // table stay intact, and a rollback restores the previous contents.
      await tx.run(`DELETE FROM ${table}`);
    }
    for (const table of BACKUP_TABLES) {
      for (const row of rows[table]) {
        const keys = Object.keys(row);
        if (keys.length === 0) continue;
        await tx.run(
          `INSERT OR REPLACE INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`,
          keys.map((k) => row[k]),
        );
        total += 1;
      }
    }
  });
  return { tables: BACKUP_TABLES.length, rows: total };
}
