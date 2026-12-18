/**
 * Multi-shop isolation. The dangerous failures are silent: a sale attributed to
 * the wrong shop, or one shop's products appearing in the other's catalogue.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';

function fresh() {
  const db = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const s of m.statements) db.exec(s);
  const ts = new Date().toISOString();
  for (const [id, name] of [['A', 'Alpha'], ['B', 'Beta']]) {
    db.prepare('INSERT INTO business (id,name,created_at,updated_at) VALUES (?,?,?,?)').run(id, name, ts, ts);
  }
  db.prepare('INSERT INTO product (id,business_id,name,price_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('pA', 'A', 'Alpha rice', 100, ts, ts);
  db.prepare('INSERT INTO product (id,business_id,name,price_minor,created_at,updated_at) VALUES (?,?,?,?,?,?)')
    .run('pB', 'B', 'Beta rice', 200, ts, ts);
  return db;
}

test('the active-business setting decides which shop loads', () => {
  const db = fresh();
  // Mirrors getBusiness: setting first, then fall back to the oldest row.
  const resolve = () => {
    const s = db.prepare("SELECT value_json FROM setting WHERE key='active_business_id'").get() as { value_json: string } | undefined;
    if (s?.value_json) {
      const hit = db.prepare('SELECT id FROM business WHERE id=?').get(s.value_json) as { id: string } | undefined;
      if (hit) return hit.id;
    }
    return (db.prepare('SELECT id FROM business ORDER BY created_at LIMIT 1').get() as { id: string }).id;
  };

  assert.equal(resolve(), 'A', 'with no setting the oldest shop loads');
  db.prepare("INSERT INTO setting (key,value_json) VALUES ('active_business_id','B')").run();
  assert.equal(resolve(), 'B');
});

test('a setting pointing at a deleted shop falls back instead of loading nothing', () => {
  const db = fresh();
  db.prepare("INSERT INTO setting (key,value_json) VALUES ('active_business_id','gone')").run();
  const s = db.prepare("SELECT value_json FROM setting WHERE key='active_business_id'").get() as { value_json: string };
  const hit = db.prepare('SELECT id FROM business WHERE id=?').get(s.value_json);
  assert.equal(hit, undefined, 'the stale id matches nothing');
  // Callers must then use the fallback, which selects a real shop.
  const fallback = db.prepare('SELECT id FROM business ORDER BY created_at LIMIT 1').get() as { id: string };
  assert.equal(fallback.id, 'A');
});

test('catalogue queries are scoped, so shops never see each others products', () => {
  const db = fresh();
  const forA = db.prepare('SELECT name FROM product WHERE business_id=? ORDER BY name').all('A') as { name: string }[];
  const forB = db.prepare('SELECT name FROM product WHERE business_id=? ORDER BY name').all('B') as { name: string }[];
  assert.deepEqual(forA.map((r) => r.name), ['Alpha rice']);
  assert.deepEqual(forB.map((r) => r.name), ['Beta rice']);
});

test('deleting a shop removes only its rows', () => {
  const db = fresh();
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[];
  const owned = tables.filter((t) => (db.prepare(`PRAGMA table_info('${t.name}')`).all() as { name: string }[]).some((c) => c.name === 'business_id'));
  for (const t of owned) db.prepare(`DELETE FROM "${t.name}" WHERE business_id=?`).run('A');
  db.prepare('DELETE FROM business WHERE id=?').run('A');

  const shops = (db.prepare('SELECT id FROM business').all() as { id: string }[]).map((r) => r.id);
  const products = (db.prepare('SELECT id FROM product').all() as { id: string }[]).map((r) => r.id);
  assert.deepEqual(shops, ['B']);
  assert.deepEqual(products, ['pB']);
  assert.ok(owned.length >= 25, `expected many owned tables, found ${owned.length}`);
});
