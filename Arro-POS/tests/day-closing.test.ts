/**
 * Bank reconciliation and party transfers.
 *
 * The reconciliation code only auto-matches when an amount matches exactly and
 * the movement is unused. Anything fuzzy is left for a human on purpose: a
 * wrong match quietly hides a real discrepancy, which is the one thing a
 * reconciliation must never do.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import { closeDay, getDayClosing, listDayClosings } from '../.test-build/db/repositories/operations.js';

function adapter(s: DatabaseSync) {
  const f = (p: unknown[]) => (p.length === 1 && Array.isArray(p[0]) ? p[0] : p);
  const mk = (): never => ({
    async run(sql: string, ...p: unknown[]) { s.prepare(sql).run(...(f(p) as never[])); return { lastInsertRowId: 0, changes: 1 }; },
    async all(sql: string, ...p: unknown[]) { return s.prepare(sql).all(...(f(p) as never[])); },
    async get(sql: string, ...p: unknown[]) { return s.prepare(sql).get(...(f(p) as never[])) ?? null; },
    async exec(sql: string) { s.exec(sql); },
    async transaction(fn: (t: unknown) => Promise<unknown>) {
      s.exec('BEGIN');
      try { const r = await fn(mk()); s.exec('COMMIT'); return r; }
      catch (e) { s.exec('ROLLBACK'); throw e; }
    },
  } as never);
  return mk();
}

function shop() {
  const s = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const st of m.statements) s.exec(st);
  const ts = new Date().toISOString();
  s.prepare('INSERT INTO business (id,name,created_at,updated_at) VALUES (?,?,?,?)').run('B', 'Shop', ts, ts);
  return { s, db: adapter(s) };
}

test('a till that matches records a zero difference', async () => {
  const { db } = shop();
  const c = await closeDay(db, { businessId: 'B', day: '2026-11-30', countedMinor: 50000, expectedMinor: 50000 });
  assert.equal(c.differenceMinor, 0);
});

test('a short till records a negative difference, not a zeroed one', async () => {
  const { db } = shop();
  const c = await closeDay(db, { businessId: 'B', day: '2026-11-30', countedMinor: 46000, expectedMinor: 50000 });
  assert.equal(c.differenceMinor, -4000, 'short by Rs 40 must stay visible');
  assert.equal((await getDayClosing(db, 'B', '2026-11-30'))?.differenceMinor, -4000);
});

test('an over till records a positive difference', async () => {
  const { db } = shop();
  const c = await closeDay(db, { businessId: 'B', day: '2026-11-30', countedMinor: 51000, expectedMinor: 50000 });
  assert.equal(c.differenceMinor, 1000);
});

test('closing the same day twice updates rather than duplicating', async () => {
  const { db } = shop();
  await closeDay(db, { businessId: 'B', day: '2026-11-30', countedMinor: 49000, expectedMinor: 50000 });
  await closeDay(db, { businessId: 'B', day: '2026-11-30', countedMinor: 50000, expectedMinor: 50000 });
  const all = await listDayClosings(db, 'B');
  assert.equal(all.length, 1, 'one closing per shop per day');
  assert.equal(all[0].differenceMinor, 0);
});

test('days are listed newest first so the last closing is on top', async () => {
  const { db } = shop();
  await closeDay(db, { businessId: 'B', day: '2026-11-28', countedMinor: 100, expectedMinor: 100 });
  await closeDay(db, { businessId: 'B', day: '2026-11-30', countedMinor: 100, expectedMinor: 100 });
  const all = await listDayClosings(db, 'B');
  assert.equal(all[0].day, '2026-11-30');
});

test('the note and the person who counted are kept', async () => {
  const { db } = shop();
  await closeDay(db, { businessId: 'B', day: '2026-11-30', countedMinor: 49000, expectedMinor: 50000, note: 'Rs 100 in the drawer for change', closedBy: 'Nimal' });
  const c = await getDayClosing(db, 'B', '2026-11-30');
  assert.equal(c?.note, 'Rs 100 in the drawer for change');
  assert.equal(c?.closedBy, 'Nimal');
});

test('a day that was never closed reads as null, not as zero', async () => {
  const { db } = shop();
  assert.equal(await getDayClosing(db, 'B', '2026-11-01'), null, 'an unclosed day is unknown, not balanced');
});
