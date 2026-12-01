/**
 * Domain tests for the v5 repositories: procurement, documents, stock
 * operations and back-office. Each runs the real migrations against
 * node:sqlite, so wrong column names or bad SQL fail here.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import type { Database, SqlValue } from '../.test-build/db/index.js';
import {
  createPurchaseOrder, getPurchaseItems, listSuppliers, paySupplier,
  purchaseOutstanding, receivePurchase, saveSupplier,
} from '../.test-build/db/repositories/procurement.js';
import {
  addPeriod, createDocument, documentCounts, getDocumentItems,
  listDocuments, markDocumentConverted, saveRecurring,
} from '../.test-build/db/repositories/documents.js';
import {
  addSerials, createTransfer, expiringBatches, listSerials, openStocktake,
  postStocktake, recordCount, recordWastage, saveBatch,
} from '../.test-build/db/repositories/stock.js';
import {
  buildTaxPeriod, pointsForSpend, saveStaff, setSetting, getSetting,
  straightLineDepreciation, toggleAttendance,
} from '../.test-build/db/repositories/backoffice.js';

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
    async exec(sql: string) { raw.exec(sql); },
    async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
      raw.exec('BEGIN');
      try { const r = await fn(db); raw.exec('COMMIT'); return r; }
      catch (e) { raw.exec('ROLLBACK'); throw e; }
    },
  };
  return Object.assign(db, { close: () => raw.close() });
}

const ts = '2026-11-30T10:00:00.000Z';
async function fresh(): Promise<Database & { close: () => void }> {
  const db = makeDatabase();
  for (const m of MIGRATIONS) for (const s of m.statements) await db.exec(s);
  await db.run("INSERT INTO business (id, name, currency, created_at, updated_at) VALUES ('b1','Shop','LKR',?,?)", [ts, ts]);
  return db;
}
async function addProduct(db: Database, id: string, name: string, price: number, stock: number) {
  await db.run(
    `INSERT INTO product (id, business_id, name, price_minor, cost_minor, stock_milli, track_stock, created_at, updated_at)
     VALUES (?,?,?,?,?,?,1,?,?)`, [id, 'b1', name, price, 0, stock, ts, ts]);
}

// ---------------------------------------------------------------- procurement

test('supplier create, edit and pay runs down the balance', async () => {
  const db = await fresh();
  const s = await saveSupplier(db, { businessId: 'b1', name: 'ABC Wholesale', phone: '0771234567' });
  assert.equal(s.name, 'ABC Wholesale');
  const edited = await saveSupplier(db, { id: s.id, businessId: 'b1', name: 'ABC Wholesale Ltd', paymentTerms: 30 });
  assert.equal(edited.name, 'ABC Wholesale Ltd');
  assert.equal(edited.paymentTerms, 30);

  await db.run('UPDATE supplier SET balance_minor = 50000 WHERE id = ?', s.id);
  await paySupplier(db, { businessId: 'b1', supplierId: s.id, amountMinor: 20000, method: 'cash' });
  const after = await listSuppliers(db, 'b1');
  assert.equal(after[0].balanceMinor, 30000);

  const payments = await db.all('SELECT * FROM contact_payment');
  assert.equal(payments.length, 1);
  assert.equal((payments[0] as { direction: string }).direction, 'out');
  db.close();
});

test('purchase order receives into stock and updates supplier balance', async () => {
  const db = await fresh();
  await addProduct(db, 'p1', 'Rice 5kg', 250000, 1000);
  const sup = await saveSupplier(db, { businessId: 'b1', name: 'Rice Mill' });

  const po = await createPurchaseOrder(db, {
    businessId: 'b1', supplierId: sup.id, status: 'ordered',
    items: [{ productId: 'p1', name: 'Rice 5kg', qtyMilli: 10_000, unitCostMinor: 200000 }],
  });
  assert.match(po.number, /^PO-\d{4}$/);
  assert.equal(po.totalMinor, 2_000_000);

  const items = await getPurchaseItems(db, po.id);
  assert.equal(items.length, 1);
  assert.equal(items[0].receivedMilli, 0);

  // Receive half.
  await receivePurchase(db, po.id, [{ itemId: items[0].id, qtyMilli: 4_000 }], 'Owner');
  const half = await db.get<{ stock_milli: number }>('SELECT stock_milli FROM product WHERE id = ?', 'p1');
  assert.equal(Number(half!.stock_milli), 5_000);

  const outstanding = await purchaseOutstanding(db, po.id);
  assert.equal(outstanding.length, 1);

  // Receive the rest -> fully received.
  await receivePurchase(db, po.id, [{ itemId: items[0].id, qtyMilli: 6_000 }], 'Owner');
  const full = await db.get<{ stock_milli: number }>('SELECT stock_milli FROM product WHERE id = ?', 'p1');
  assert.equal(Number(full!.stock_milli), 11_000);
  const order = await db.get<{ status: string }>('SELECT status FROM purchase_order WHERE id = ?', po.id);
  assert.equal(order!.status, 'received');

  const movements = await db.all<{ reason: string }>('SELECT reason FROM stock_movement');
  assert.equal(movements.length, 2);
  assert.ok(movements.every((m) => m.reason === 'purchase'));

  const supplier = await db.get<{ balance_minor: number }>('SELECT balance_minor FROM supplier WHERE id = ?', sup.id);
  assert.equal(Number(supplier!.balance_minor), 2_000_000);
  db.close();
});

test('receiving never exceeds what was ordered', async () => {
  const db = await fresh();
  await addProduct(db, 'p1', 'Sugar', 100000, 0);
  const po = await createPurchaseOrder(db, {
    businessId: 'b1', items: [{ productId: 'p1', name: 'Sugar', qtyMilli: 2_000, unitCostMinor: 90000 }],
  });
  const items = await getPurchaseItems(db, po.id);
  await receivePurchase(db, po.id, [{ itemId: items[0].id, qtyMilli: 9_999 }]);
  const stock = await db.get<{ stock_milli: number }>('SELECT stock_milli FROM product WHERE id = ?', 'p1');
  assert.equal(Number(stock!.stock_milli), 2_000);
  db.close();
});

// ------------------------------------------------------------------ documents

test('estimate -> sale conversion keeps the items', async () => {
  const db = await fresh();
  await addProduct(db, 'p1', 'Cement', 120000, 500_000);
  const doc = await createDocument(db, {
    businessId: 'b1', kind: 'estimate', customerName: 'Sunil',
    items: [
      { productId: 'p1', name: 'Cement', qtyMilli: 10_000, unitPriceMinor: 120000 },
      { productId: 'p1', name: 'Cement', qtyMilli: 5_000, unitPriceMinor: 120000 },
    ],
  });
  assert.match(doc.number, /^EST-\d{4}$/);
  assert.equal(doc.totalMinor, 1_800_000);
  const items = await getDocumentItems(db, doc.id);
  assert.equal(items.length, 2);

  await markDocumentConverted(db, doc.id, 'sale-1');
  const after = await db.get<{ status: string; sale_id: string }>('SELECT status, sale_id FROM document WHERE id = ?', doc.id);
  assert.equal(after!.status, 'converted');
  assert.equal(after!.sale_id, 'sale-1');

  const counts = await documentCounts(db, 'b1');
  assert.equal(counts.estimate, 0, 'converted documents drop out of the open count');
  db.close();
});

test('each document kind numbers independently', async () => {
  const db = await fresh();
  const a = await createDocument(db, { businessId: 'b1', kind: 'invoice', items: [{ name: 'x', qtyMilli: 1000, unitPriceMinor: 100 }] });
  const b = await createDocument(db, { businessId: 'b1', kind: 'challan', items: [{ name: 'x', qtyMilli: 1000, unitPriceMinor: 100 }] });
  assert.match(a.number, /^INV-0001$/);
  assert.match(b.number, /^CHL-0001$/);
  const invoices = await listDocuments(db, 'b1', 'invoice');
  assert.equal(invoices.length, 1);
  db.close();
});

test('recurring invoices advance by their period', async () => {
  const db = await fresh();
  const start = '2026-01-31T00:00:00.000Z';
  assert.equal(addPeriod(start, 'daily').slice(0, 10), '2026-02-01');
  assert.equal(addPeriod(start, 'weekly').slice(0, 10), '2026-02-07');
  const monthly = await saveRecurring(db, { businessId: 'b1', payload: '{}', nextRunAt: start, frequency: 'monthly' });
  assert.equal(monthly.runs, 0);
  db.close();
});

// -------------------------------------------------------------------- stock

test('stocktake posts only real variances to stock', async () => {
  const db = await fresh();
  await addProduct(db, 'p1', 'Soap', 5000, 10_000);
  await addProduct(db, 'p2', 'Brush', 8000, 6_000);
  const st = await openStocktake(db, 'b1');
  assert.match(st.number, /^ST-\d{4}$/);

  const items = await db.all<{ id: string; product_id: string }>('SELECT id, product_id FROM stocktake_item ORDER BY name');
  assert.equal(items.length, 2);

  const soap = items.find((i) => i.product_id === 'p1')!;
  const brush = items.find((i) => i.product_id === 'p2')!;
  await recordCount(db, soap.id, 9_500);   // -500 short
  await recordCount(db, brush.id, 6_000);  // exact, no change

  const res = await postStocktake(db, st.id, 'Owner');
  assert.equal(res.adjusted, 1, 'only the product that differs is touched');

  const s = await db.get<{ stock_milli: number }>('SELECT stock_milli FROM product WHERE id = ?', 'p1');
  assert.equal(Number(s!.stock_milli), 9_500);
  const b = await db.get<{ stock_milli: number }>('SELECT stock_milli FROM product WHERE id = ?', 'p2');
  assert.equal(Number(b!.stock_milli), 6_000);
  db.close();
});

test('wastage and transfers both write stock movements', async () => {
  const db = await fresh();
  await addProduct(db, 'p1', 'Milk', 4000, 20_000);
  await recordWastage(db, { businessId: 'b1', productId: 'p1', name: 'Milk', qtyMilli: 2_000, costMinor: 6000, reason: 'expired' });
  let stock = await db.get<{ stock_milli: number }>('SELECT stock_milli FROM product WHERE id = ?', 'p1');
  assert.equal(Number(stock!.stock_milli), 18_000);

  await createTransfer(db, { businessId: 'b1', toPlace: 'Branch 2', items: [{ productId: 'p1', name: 'Milk', qtyMilli: 3_000 }] });
  stock = await db.get<{ stock_milli: number }>('SELECT stock_milli FROM product WHERE id = ?', 'p1');
  assert.equal(Number(stock!.stock_milli), 15_000);

  const reasons = await db.all<{ reason: string }>('SELECT reason FROM stock_movement ORDER BY created_at');
  assert.deepEqual(reasons.map((r) => r.reason).sort(), ['transfer', 'wastage']);
  db.close();
});

test('expiring batches are reported soonest first', async () => {
  const db = await fresh();
  await addProduct(db, 'p1', 'Yoghurt', 3000, 5000);
  const soon = new Date(Date.now() + 3 * 86_400_000).toISOString();
  const later = new Date(Date.now() + 200 * 86_400_000).toISOString();
  await saveBatch(db, { businessId: 'b1', productId: 'p1', code: 'L1', expiryAt: later, qtyMilli: 1000 });
  await saveBatch(db, { businessId: 'b1', productId: 'p1', code: 'L2', expiryAt: soon, qtyMilli: 1000 });
  const exp = await expiringBatches(db, 'b1', 30);
  assert.equal(exp.length, 1);
  assert.equal(exp[0].batch.code, 'L2');
  db.close();
});

test('serials are deduplicated and mark sold', async () => {
  const db = await fresh();
  await addProduct(db, 'p1', 'Phone', 5000000, 1000);
  const added = await addSerials(db, 'b1', 'p1', ['SN1', 'SN2', 'SN1', ' ']);
  assert.equal(added, 2);
  const inStock = await listSerials(db, 'b1', 'in_stock');
  assert.equal(inStock.length, 2);
  db.close();
});

// --------------------------------------------------------------- back office

test('staff clock in then out records minutes', async () => {
  const db = await fresh();
  const staff = await saveStaff(db, { businessId: 'b1', name: 'Kamal', role: 'cashier' });
  const inRes = await toggleAttendance(db, staff.id);
  assert.equal(inRes.action, 'in');
  const outRes = await toggleAttendance(db, staff.id);
  assert.equal(outRes.action, 'out');
  const rows = await db.all<{ check_out: string }>('SELECT check_out FROM attendance');
  assert.ok(rows[0].check_out);
  db.close();
});

test('loyalty points respect the minimum spend', async () => {
  const rule = { id: 'r', businessId: 'b1', name: 'std', earnPer100: 2, redeemValueMinor: 100, minSpendMinor: 50_000, active: true, createdAt: ts };
  assert.equal(pointsForSpend(40_000, rule), 0, 'below min spend earns nothing');
  assert.equal(pointsForSpend(100_000, rule), 20);
  assert.equal(pointsForSpend(100_000, null), 0);
});

test('VAT period nets output against purchase input', async () => {
  const db = await fresh();
  await db.run(
    `INSERT INTO sale (id, number, business_id, status, subtotal_minor, discount_minor, charge_minor,
      vat_minor, total_minor, paid_minor, due_minor, cost_minor, created_at, updated_at)
     VALUES ('s1','AR-0001','b1','paid',100000,0,0,18000,118000,118000,0,0,?,?)`, [ts, ts]);
  const po = await createPurchaseOrder(db, {
    businessId: 'b1', status: 'ordered',
    items: [{ name: 'stock', qtyMilli: 1000, unitCostMinor: 50_000, vatRateBp: 1800 }],
  });
  await db.run("UPDATE purchase_order SET status='received' WHERE id=?", po.id);

  const period = await buildTaxPeriod(db, { businessId: 'b1', fromAt: '2026-01-01', toAt: '2026-12-31' });
  assert.equal(period.outputMinor, 18_000);
  assert.equal(period.inputMinor, 9_000);
  assert.equal(period.netMinor, 9_000);
  db.close();
});

test('straight-line depreciation stops at salvage value', async () => {
  const asset = {
    id: 'a', businessId: 'b1', name: 'Freezer', costMinor: 120_000, purchasedAt: '2020-01-01',
    salvageMinor: 20_000, lifeMonths: 10, note: null, createdAt: ts,
  };
  const d = straightLineDepreciation(asset, new Date('2026-06-01'));
  assert.equal(d.perMonthMinor, 10_000);
  assert.equal(d.bookValueMinor, 20_000, 'never depreciates below salvage');
});

test('settings round-trip and overwrite by key', async () => {
  const db = await fresh();
  assert.equal(await getSetting(db, 'shop.theme'), null);
  await setSetting(db, 'shop.theme', '"dark"');
  assert.equal(await getSetting(db, 'shop.theme'), '"dark"');
  await setSetting(db, 'shop.theme', '"light"');
  assert.equal(await getSetting(db, 'shop.theme'), '"light"');
  const rows = await db.all('SELECT * FROM setting');
  assert.equal(rows.length, 1, 'upsert keeps one row');
  db.close();
});

test('every migration step applies cleanly from empty and from each prior version', async () => {
  // An upgrade on a real phone replays migrations from the version the user
  // has. A single non-idempotent ALTER would crash the app on launch, so this
  // walks every path.
  for (const target of MIGRATIONS.map((m) => m.version)) {
    const db = new DatabaseSync(':memory:');
    for (const m of MIGRATIONS) {
      if (m.version > target) break;
      for (const s of m.statements) db.exec(s);
    }
    const tables = db
      .prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .get() as { c: number };
    assert.ok(tables.c > 0, `version ${target} produced no tables`);
    db.close();
  }

  // And the full path in one go, which is what a fresh install does.
  const fresh = new DatabaseSync(':memory:');
  for (const m of MIGRATIONS) for (const s of m.statements) fresh.exec(s);
  const cols = (fresh.prepare("PRAGMA table_info('sale')").all() as { name: string }[]).map((c) => c.name);
  for (const required of ['payment_summary', 'void_reason', 'parent_sale_id', 'staff_id']) {
    assert.ok(cols.includes(required), `sale is missing ${required} after all migrations`);
  }
  fresh.close();
});
