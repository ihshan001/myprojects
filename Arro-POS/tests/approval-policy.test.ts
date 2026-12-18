/**
 * The discount gate. If this is wrong in the permissive direction, a cashier
 * can under-ring any bill; if it is wrong the other way, the shop cannot sell
 * anything with a discount.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import {
  discountNeedsApproval, readDiscountThreshold, writeDiscountThreshold,
} from '../.test-build/db/repositories/operations.js';

function adapter(sqlite: DatabaseSync) {
  const flat = (params: unknown[]) => (params.length === 1 && Array.isArray(params[0]) ? params[0] : params);
  return {
    async run(sql: string, ...p: unknown[]) { sqlite.prepare(sql).run(...(flat(p) as never[])); return { lastInsertRowId: 0, changes: 1 }; },
    async all(sql: string, ...p: unknown[]) { return sqlite.prepare(sql).all(...(flat(p) as never[])); },
    async get(sql: string, ...p: unknown[]) { return sqlite.prepare(sql).get(...(flat(p) as never[])) ?? null; },
    async exec(sql: string) { sqlite.exec(sql); },
    async transaction(fn: (tx: unknown) => Promise<unknown>) { return fn(adapter(sqlite)); },
  } as never;
}

function db() {
  const sqlite = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const s of m.statements) sqlite.exec(s);
  return adapter(sqlite);
}

test('with no threshold set, any discount needs approval', async () => {
  const d = db();
  assert.equal(await readDiscountThreshold(d), 0);
  assert.equal(await discountNeedsApproval(d, 100, 100000), true);
});

test('no discount never needs approval', async () => {
  const d = db();
  assert.equal(await discountNeedsApproval(d, 0, 100000), false);
});

test('a discount under the threshold and under 5% passes', async () => {
  const d = db();
  await writeDiscountThreshold(d, 50000);
  // 400 rupees on a 20,000 rupee bill: under both tests.
  assert.equal(await discountNeedsApproval(d, 40000, 2000000), false);
});

test('a discount over the threshold needs approval', async () => {
  const d = db();
  await writeDiscountThreshold(d, 50000);
  assert.equal(await discountNeedsApproval(d, 60000, 5000000), true);
});

test('a small absolute discount that is a big share of a tiny bill still needs approval', async () => {
  const d = db();
  await writeDiscountThreshold(d, 100000);
  // 300 rupees off a 1,000 rupee bill is only under the absolute threshold but
  // is 30% of the bill, which is the case a threshold alone would miss.
  assert.equal(await discountNeedsApproval(d, 30000, 100000), true);
});

test('the threshold round-trips and clamps negatives', async () => {
  const d = db();
  await writeDiscountThreshold(d, 12345);
  assert.equal(await readDiscountThreshold(d), 12345);
  await writeDiscountThreshold(d, -500);
  assert.equal(await readDiscountThreshold(d), 0);
});
