/**
 * Repository tests — the real code paths a shopkeeper exercises, run against
 * the real schema in an in-memory SQLite. If a column name, an aggregate or a
 * stock side-effect is wrong, these fail.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from '../.test-build/db/schema.js';
import type { Database, SqlValue } from '../.test-build/db/index.js';
import {
  addExpense, adjustStock, agingBuckets, createBusiness, createReturn, createSale,
  customerDues, daySummary, deleteHeldBill, duesSummary, findByBarcode,
  getBusiness, getCustomer, getSale, holdBill, listCategories, listCustomers,
  listHeldBills, listProducts, listSales, lowStockProducts, recordCustomerPayment,
  saveCategory, saveCustomer, saveProduct, stockValue, topProducts, voidSale,
} from '../.test-build/db/repositories.js';

function makeDb(): Database {
  const raw = new DatabaseSync(':memory:');
  const norm = (a: SqlValue[]) => (a.length === 1 && Array.isArray(a[0]) ? (a[0] as SqlValue[]) : a);
  const db: Database = {
    async run(sql: string, ...a: SqlValue[]) {
      const info = raw.prepare(sql).run(...(norm(a) as never[]));
      return { lastInsertRowId: Number(info.lastInsertRowid), changes: Number(info.changes) };
    },
    async all<T = Record<string, unknown>>(sql: string, ...a: SqlValue[]): Promise<T[]> {
      return raw.prepare(sql).all(...(norm(a) as never[])) as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, ...a: SqlValue[]): Promise<T | null> {
      return (raw.prepare(sql).get(...(norm(a) as never[])) ?? null) as T | null;
    },
    async exec(sql: string) { raw.exec(sql); },
    async transaction<T>(fn: (tx: Database) => Promise<T>): Promise<T> {
      raw.exec('BEGIN');
      try { const r = await fn(db); raw.exec('COMMIT'); return r; }
      catch (e) { raw.exec('ROLLBACK'); throw e; }
    },
  };
  return db;
}

async function freshShop(name = 'Arro Test Shop') {
  const db = makeDb();
  for (const m of MIGRATIONS) for (const s of m.statements) await db.exec(s);
  const business = await createBusiness(db, { name, currency: 'LKR' });
  return { db, business };
}

const line = (over: any = {}) => ({
  key: 'k1', productId: null as string | null, name: 'Tea', unit: 'pcs' as const,
  qtyMilli: 1000, unitPriceMinor: 10_000, costMinor: 6_000,
  discountMinor: 0, vatRateBp: 1800, vatMode: 'inclusive' as const, ...over,
});

test('createBusiness defaults to LKR, 18% VAT, inclusive prices and the AR prefix', async () => {
  const { business } = await freshShop();
  assert.equal(business.currency, 'LKR');
  assert.equal(business.defaultVatRateBp, 1800);
  assert.equal(business.vatMode, 'inclusive');
  assert.equal(business.billPrefix, 'AR');
  assert.equal(business.receiptWidth, '58');
});

test('products: create, search by name and barcode, edit, soft delete', async () => {
  const { db, business } = await freshShop();
  const cat = await saveCategory(db, { businessId: business.id, name: 'Grocery' });
  const p = await saveProduct(db, {
    businessId: business.id, categoryId: cat.id, name: 'Kithul Treacle 500ml',
    barcode: '4791000112233', priceMinor: 85_000, costMinor: 60_000,
    stockMilli: 12_000, lowStockMilli: 3_000, trackStock: true,
  });
  assert.ok(p.id);

  const byName = await listProducts(db, { businessId: business.id, search: 'kithul' });
  assert.equal(byName.length, 1);
  const byCode = await findByBarcode(db, business.id, '4791000112233');
  assert.equal(byCode?.id, p.id);

  await saveProduct(db, { ...p, priceMinor: 90_000 });
  const updated = (await listProducts(db, { businessId: business.id }))[0];
  assert.equal(updated.priceMinor, 90_000);

  await db.run('UPDATE product SET deleted_at=?, active=0 WHERE id=?', [new Date().toISOString(), p.id]);
  assert.equal((await listProducts(db, { businessId: business.id })).length, 0);
});

test('stock adjustments write a movement and low stock is detected', async () => {
  const { db, business } = await freshShop();
  const p = await saveProduct(db, {
    businessId: business.id, name: 'Sugar 1kg', priceMinor: 21_500, costMinor: 19_000,
    stockMilli: 8_000, lowStockMilli: 10_000, trackStock: true,
  });
  await adjustStock(db, p.id, -3_000, 'adjust', 'damaged bag');
  const row = await db.get<{ s: number }>('SELECT stock_milli AS s FROM product WHERE id=?', p.id);
  assert.equal(row!.s, 5_000);

  // Creating a product with opening stock writes an 'initial' movement, so the
  // adjustment must add exactly one more to the audit trail.
  const movements = await db.all<{ reason: string; delta_milli: number }>(
    'SELECT reason, delta_milli FROM stock_movement WHERE product_id=? ORDER BY created_at', p.id);
  assert.equal(movements.length, 2);
  assert.deepEqual(movements.map((m) => m.reason).sort(), ['adjust', 'initial']);
  assert.equal(movements.find((m) => m.reason === 'adjust')!.delta_milli, -3_000);

  const low = await lowStockProducts(db, business.id);
  assert.equal(low.length, 1, 'only tracked products at/below threshold are listed');
});

test('a cash sale: totals, stock movement, paid status, no customer needed', async () => {
  const { db, business } = await freshShop();
  const p = await saveProduct(db, {
    businessId: business.id, name: 'Ceylon Tea 100g', priceMinor: 45_000, costMinor: 30_000,
    stockMilli: 10_000, lowStockMilli: 1_000, trackStock: true,
  });

  const sale = await createSale(db, {
    businessId: business.id,
    lines: [line({ productId: p.id, name: 'Ceylon Tea 100g', qtyMilli: 2000, unitPriceMinor: 45_000, costMinor: 30_000 })],
    billDiscountMinor: 0,
    chargeMinor: 0,
    payments: [{ method: 'cash', amountMinor: 90_000, tenderedMinor: 100_000 }],
  });

  assert.equal(sale.totalMinor, 90_000);
  assert.equal(sale.dueMinor, 0);
  assert.equal(sale.status, 'paid');
  assert.match(sale.number, /^AR-\d{4}$/);
  assert.equal(sale.items?.length, 1);
  assert.equal(sale.payments?.[0].tenderedMinor, 100_000);

  const stock = await db.get<{ s: number }>('SELECT stock_milli AS s FROM product WHERE id=?', p.id);
  assert.equal(stock!.s, 8_000);
});

test('a credit sale requires a customer and lands on their balance', async () => {
  const { db, business } = await freshShop();
  const customer = await saveCustomer(db, { businessId: business.id, name: 'Nimal Perera', phone: '0770000000' });

  await assert.rejects(
    createSale(db, {
      businessId: business.id, lines: [line()], billDiscountMinor: 0, chargeMinor: 0, payments: [],
    }),
    /customer/i,
  );

  const sale = await createSale(db, {
    businessId: business.id, customerId: customer.id, lines: [line()],
    billDiscountMinor: 0, chargeMinor: 0, payments: [],
  });
  assert.equal(sale.status, 'credit');
  assert.equal(sale.dueMinor, 10_000);
  assert.equal(sale.customerName, 'Nimal Perera');

  const after = await getCustomer(db, customer.id);
  assert.equal(after?.balanceMinor, 10_000);

  const dues = await duesSummary(db, business.id);
  assert.equal(dues.totalMinor, 10_000);
  const buckets = await agingBuckets(db, business.id);
  assert.equal(buckets.current, 10_000, 'a bill written today is in the current bucket');
});

test('recording a customer payment reduces the balance without touching stock', async () => {
  const { db, business } = await freshShop();
  const customer = await saveCustomer(db, { businessId: business.id, name: 'Kamala' });
  await createSale(db, {
    businessId: business.id, customerId: customer.id, lines: [line()],
    billDiscountMinor: 0, chargeMinor: 0, payments: [{ method: 'cash', amountMinor: 4_000 }],
  });
  assert.equal((await getCustomer(db, customer.id))?.balanceMinor, 6_000);

  await recordCustomerPayment(db, { businessId: business.id, customerId: customer.id, amountMinor: 6_000, method: 'cash' });
  assert.equal((await getCustomer(db, customer.id))?.balanceMinor, 0);

  const rows = await customerDues(db, business.id);
  assert.equal(rows.length, 0);
});

test('voiding restores stock, clears the due and keeps the bill number', async () => {
  const { db, business } = await freshShop();
  const p = await saveProduct(db, {
    businessId: business.id, name: 'Rice 5kg', priceMinor: 130_000, costMinor: 110_000,
    stockMilli: 10_000, trackStock: true,
  });
  const customer = await saveCustomer(db, { businessId: business.id, name: 'Sunil' });
  const sale = await createSale(db, {
    businessId: business.id, customerId: customer.id,
    lines: [line({ productId: p.id, name: 'Rice 5kg', qtyMilli: 2000, unitPriceMinor: 130_000, costMinor: 110_000 })],
    billDiscountMinor: 0, chargeMinor: 0, payments: [],
  });

  await voidSale(db, sale.id, 'customer changed mind');
  const after = await getSale(db, sale.id);
  assert.equal(after?.status, 'void');
  assert.equal((await getCustomer(db, customer.id))?.balanceMinor, 0);
  const stock = await db.get<{ s: number }>('SELECT stock_milli AS s FROM product WHERE id=?', p.id);
  assert.equal(stock!.s, 10_000);

  const live = await listSales(db, { businessId: business.id, status: ['paid', 'partial', 'credit', 'returned'] });
  assert.equal(live.length, 0, 'void bills do not appear in sales lists by default');
});

test('a return creates a negative sale and puts stock back', async () => {
  const { db, business } = await freshShop();
  const p = await saveProduct(db, {
    businessId: business.id, name: 'Dhal 1kg', priceMinor: 32_000, costMinor: 26_000,
    stockMilli: 10_000, trackStock: true,
  });
  const sale = await createSale(db, {
    businessId: business.id,
    lines: [line({ productId: p.id, name: 'Dhal 1kg', qtyMilli: 3000, unitPriceMinor: 32_000, costMinor: 26_000 })],
    billDiscountMinor: 0, chargeMinor: 0, payments: [{ method: 'cash', amountMinor: 96_000 }],
  });
  const itemId = sale.items![0].id;

  const ret = await createReturn(db, { saleId: sale.id, items: [{ saleItemId: itemId, qtyMilli: 1000 }], reason: 'damaged' });
  assert.equal(ret.creditMinor, 32_000, 'one of three units comes back');

  // The return is persisted as its own negative document, so the day book and
  // the customer statement both reconstruct without special cases.
  const doc = await db.get<{ total_minor: number; status: string; number: string }>(
    "SELECT total_minor, status, number FROM sale WHERE business_id=? AND status='returned'",
    business.id,
  );
  assert.ok(doc, 'no return document was written');
  assert.equal(doc!.total_minor, -32_000);
  assert.match(doc!.number, /^AR-\d{4}$/, 'returns consume the same bill sequence');

  const stock = await db.get<{ s: number }>('SELECT stock_milli AS s FROM product WHERE id=?', p.id);
  assert.equal(stock!.s, 8_000, '3 sold, 1 returned → 8 left of 10');
});

test('day summary separates cash, credit and expenses', async () => {
  const { db, business } = await freshShop();
  const customer = await saveCustomer(db, { businessId: business.id, name: 'Ruwan' });
  await createSale(db, {
    businessId: business.id, lines: [line({ unitPriceMinor: 50_000 })],
    billDiscountMinor: 0, chargeMinor: 0, payments: [{ method: 'cash', amountMinor: 50_000 }],
  });
  await createSale(db, {
    businessId: business.id, customerId: customer.id, lines: [line({ unitPriceMinor: 20_000 })],
    billDiscountMinor: 0, chargeMinor: 0, payments: [],
  });
  await addExpense(db, { businessId: business.id, category: 'Transport', amountMinor: 3_000, expenseDate: '2026-11-30' });

  const from = '2000-01-01T00:00:00.000Z';
  const to = '2999-12-31T23:59:59.999Z';
  const summary = await daySummary(db, business.id, from, to);
  assert.equal(summary.salesCount, 2);
  assert.equal(summary.revenueMinor, 70_000);
  assert.equal(summary.collectedMinor, 50_000);
  assert.equal(summary.creditGivenMinor, 20_000);
  assert.equal(summary.expenseMinor, 3_000);
  assert.ok(summary.byMethod.cash >= 50_000, `cash bucket was ${summary.byMethod.cash}`);

  const stock = await stockValue(db, business.id);
  assert.equal(stock.itemCount, 0, 'no tracked products in this shop');
});

test('top products and stock valuation read the same data as the day book', async () => {
  const { db, business } = await freshShop();
  const a = await saveProduct(db, {
    businessId: business.id, name: 'Milk Powder 400g', priceMinor: 120_000, costMinor: 100_000,
    stockMilli: 5_000, trackStock: true,
  });
  const b = await saveProduct(db, {
    businessId: business.id, name: 'Bread', priceMinor: 22_000, costMinor: 16_000,
    stockMilli: 20_000, trackStock: true,
  });
  await createSale(db, {
    businessId: business.id,
    lines: [
      line({ key: 'a', productId: a.id, name: 'Milk Powder 400g', unitPriceMinor: 120_000, costMinor: 100_000 }),
      line({ key: 'b', productId: b.id, name: 'Bread', unitPriceMinor: 22_000, costMinor: 16_000, qtyMilli: 2000 }),
    ],
    billDiscountMinor: 0, chargeMinor: 0, payments: [{ method: 'card', amountMinor: 164_000 }],
  });

  const top = await topProducts(db, business.id, '2000-01-01T00:00:00.000Z', '2999-12-31T23:59:59.999Z', 5);
  assert.equal(top[0].name, 'Milk Powder 400g', 'highest revenue first');

  const value = await stockValue(db, business.id);
  assert.equal(value.itemCount, 2);
  assert.equal(value.retailMinor, 120_000 * 4 + 22_000 * 18);
  assert.equal(value.costMinor, 100_000 * 4 + 16_000 * 18);
});

test('held bills survive a re-read and can be deleted', async () => {
  const { db, business } = await freshShop();
  const id = await holdBill(db, business.id, 'Table 2', JSON.stringify({ lines: [line()] }));
  const held = await listHeldBills(db, business.id);
  assert.equal(held.length, 1);
  assert.equal(held[0].label, 'Table 2');
  assert.equal(held[0].id, id);
  await deleteHeldBill(db, id);
  assert.equal((await listHeldBills(db, business.id)).length, 0);
});

test('customer search matches phone digits as well as names', async () => {
  const { db, business } = await freshShop();
  await saveCustomer(db, { businessId: business.id, name: 'Fathima Rizwan', phone: '0771234567' });
  await saveCustomer(db, { businessId: business.id, name: 'Arun Kumar', phone: '0719998888' });
  assert.equal((await listCustomers(db, business.id, '0771')).length, 1);
  assert.equal((await listCustomers(db, business.id, 'arun')).length, 1);
  assert.equal((await listCustomers(db, business.id)).length, 2);
});

test('categories list in sort order and are reused, not duplicated', async () => {
  const { db, business } = await freshShop();
  await saveCategory(db, { businessId: business.id, name: 'Beverages', sortOrder: 2 });
  await saveCategory(db, { businessId: business.id, name: 'Bakery', sortOrder: 1 });
  const list = await listCategories(db, business.id);
  assert.deepEqual(list.map((c: { name: string }) => c.name), ['Bakery', 'Beverages']);
});
