/**
 * repositories.ts — every read/write the app makes to SQLite.
 * Mapping functions keep snake_case columns away from the domain layer.
 */

import { computeCart, type CartLine } from '../core/cart';
import type { Business, Category, Customer, Expense, HeldBill, Payment, PaymentMethod, Product, Sale, SaleItem, SaleStatus, StockMovement, Supplier, Unit, VatMode } from '../core/types';
import { nowIso, uuid } from '../lib/format';
import type { Database } from './index';

const bool = (v: unknown) => Number(v) === 1;
const dt = () => nowIso();

// ---------------------------------------------------------------- business

interface BusinessRow {
  id: string; name: string; legal_name: string | null; address: string | null; phone: string | null;
  email: string | null; logo_uri: string | null; vat_number: string | null; tin: string | null;
  currency: string; default_vat_rate_bp: number; vat_mode: string; receipt_footer: string | null;
  bill_prefix: string; bill_next_number: number; low_stock_default: number; language: string;
  receipt_width: string; created_at: string; updated_at: string;
}

function toBusiness(r: BusinessRow): Business {
  return {
    id: r.id,
    name: r.name,
    legalName: r.legal_name ?? undefined,
    address: r.address ?? undefined,
    phone: r.phone ?? undefined,
    email: r.email ?? undefined,
    logoUri: r.logo_uri ?? undefined,
    vatNumber: r.vat_number ?? undefined,
    tin: r.tin ?? undefined,
    currency: r.currency,
    defaultVatRateBp: Number(r.default_vat_rate_bp),
    vatMode: r.vat_mode as VatMode,
    receiptFooter: r.receipt_footer ?? undefined,
    billPrefix: r.bill_prefix,
    billNextNumber: Number(r.bill_next_number),
    lowStockDefault: Number(r.low_stock_default),
    language: r.language,
    receiptWidth: r.receipt_width as Business['receiptWidth'],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/**
 * Which shop is open. Stored as a setting so it survives restarts; when it is
 * unset, or points at a shop that has been deleted, the first shop is used so an
 * existing install keeps working untouched.
 */
const ACTIVE_BUSINESS_KEY = 'active_business_id';

export async function getBusiness(db: Database): Promise<Business | null> {
  const active = await db.get<{ value_json: string }>(
    'SELECT value_json FROM setting WHERE key = ?', ACTIVE_BUSINESS_KEY,
  );
  if (active?.value_json) {
    const chosen = await db.get<BusinessRow>('SELECT * FROM business WHERE id = ?', active.value_json);
    if (chosen) return toBusiness(chosen);
  }
  const row = await db.get<BusinessRow>('SELECT * FROM business ORDER BY created_at LIMIT 1');
  return row ? toBusiness(row) : null;
}

/** Every shop on this device, oldest first. */
export async function listBusinesses(db: Database): Promise<Business[]> {
  const rows = await db.all<BusinessRow>('SELECT * FROM business ORDER BY created_at');
  return rows.map(toBusiness);
}

/** Switches the open shop. Callers must reload the store afterwards. */
export async function setActiveBusiness(db: Database, id: string): Promise<void> {
  await db.run(
    `INSERT INTO setting (key, value_json) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json`,
    [ACTIVE_BUSINESS_KEY, id],
  );
}

/**
 * Removing a shop deletes its own rows and nothing else. Refuses the last shop
 * (the app has no meaningful empty state) and the shop currently open.
 *
 * The 30 tables carrying `business_id` are discovered from the schema rather
 * than hard-coded, because a list written into this file would silently skip
 * tables added by later migrations and leave orphaned rows behind. Child rows
 * that inherit the shop through a parent (sale_item through sale, for example)
 * are removed by the parents' own delete rules first.
 */
export async function deleteBusiness(db: Database, id: string): Promise<{ ok: boolean; reason?: 'last' | 'active' }> {
  const all = await listBusinesses(db);
  if (all.length <= 1) return { ok: false, reason: 'last' };
  const active = await getBusiness(db);
  if (active?.id === id) return { ok: false, reason: 'active' };

  const owned = await db.all<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`,
  );
  const withBusinessId: string[] = [];
  for (const { name } of owned) {
    const cols = await db.all<{ name: string }>(`PRAGMA table_info('${name}')`);
    if (cols.some((c) => c.name === 'business_id')) withBusinessId.push(name);
  }

  await db.transaction(async (tx) => {
    for (const t of withBusinessId) {
      await tx.run(`DELETE FROM "${t}" WHERE business_id = ?`, id);
    }
    await tx.run('DELETE FROM business WHERE id = ?', id);
  });
  return { ok: true };
}

export async function createBusiness(db: Database, input: Partial<Business> & { name: string }): Promise<Business> {
  const id = input.id ?? uuid();
  const ts = dt();
  await db.run(
    `INSERT INTO business (id, name, legal_name, address, phone, email, logo_uri, vat_number, tin, currency,
      default_vat_rate_bp, vat_mode, receipt_footer, bill_prefix, bill_next_number, low_stock_default, language,
      receipt_width, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      id, input.name, input.legalName ?? null, input.address ?? null, input.phone ?? null, input.email ?? null,
      input.logoUri ?? null, input.vatNumber ?? null, input.tin ?? null, input.currency ?? 'LKR',
      input.defaultVatRateBp ?? 1800, input.vatMode ?? 'inclusive', input.receiptFooter ?? null,
      input.billPrefix ?? 'AR', input.billNextNumber ?? 1, input.lowStockDefault ?? 5,
      input.language ?? 'en', input.receiptWidth ?? '58', ts, ts,
    ],
  );
  const created = await getBusiness(db);
  if (!created) throw new Error('business insert failed');
  return created;
}

export async function updateBusiness(db: Database, id: string, patch: Partial<Business>): Promise<void> {
  const current = await getBusiness(db);
  if (!current) return;
  const next = { ...current, ...patch };
  await db.run(
    `UPDATE business SET name=?, legal_name=?, address=?, phone=?, email=?, logo_uri=?, vat_number=?, tin=?,
      currency=?, default_vat_rate_bp=?, vat_mode=?, receipt_footer=?, bill_prefix=?, low_stock_default=?,
      language=?, receipt_width=?, updated_at=? WHERE id=?`,
    [
      next.name, next.legalName ?? null, next.address ?? null, next.phone ?? null, next.email ?? null,
      next.logoUri ?? null, next.vatNumber ?? null, next.tin ?? null, next.currency, next.defaultVatRateBp,
      next.vatMode, next.receiptFooter ?? null, next.billPrefix, next.lowStockDefault, next.language,
      next.receiptWidth, dt(), id,
    ],
  );
}

/** Atomically take the next bill number (safe against concurrent saves). */
async function takeBillNumber(db: Database, businessId: string): Promise<{ number: string; prefix: string }> {
  const row = await db.get<{ bill_prefix: string; bill_next_number: number }>(
    'SELECT bill_prefix, bill_next_number FROM business WHERE id = ?', businessId,
  );
  const prefix = row?.bill_prefix ?? 'AR';
  const next = Number(row?.bill_next_number ?? 1);
  await db.run('UPDATE business SET bill_next_number = ? WHERE id = ?', [next + 1, businessId]);
  return { number: `${prefix}-${String(next).padStart(4, '0')}`, prefix };
}

// ---------------------------------------------------------------- categories

interface CategoryRow {
  id: string; business_id: string; name: string; color: string | null; sort_order: number;
  active: number; created_at: string; updated_at: string;
}

function toCategory(r: CategoryRow): Category {
  return {
    id: r.id, businessId: r.business_id, name: r.name, color: r.color ?? undefined,
    sortOrder: Number(r.sort_order), active: bool(r.active), createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

export async function listCategories(db: Database, businessId: string): Promise<Category[]> {
  const rows = await db.all<CategoryRow>(
    'SELECT * FROM category WHERE business_id = ? AND active = 1 ORDER BY sort_order, name', businessId,
  );
  return rows.map(toCategory);
}

export async function saveCategory(db: Database, input: Partial<Category> & { businessId: string; name: string }): Promise<Category> {
  const ts = dt();
  if (input.id) {
    await db.run('UPDATE category SET name=?, color=?, sort_order=?, updated_at=? WHERE id=?', [
      input.name, input.color ?? null, input.sortOrder ?? 0, ts, input.id,
    ]);
    const row = await db.get<CategoryRow>('SELECT * FROM category WHERE id=?', input.id);
    return toCategory(row as CategoryRow);
  }
  const id = uuid();
  await db.run(
    'INSERT INTO category (id, business_id, name, color, sort_order, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)',
    [id, input.businessId, input.name, input.color ?? null, input.sortOrder ?? 0, 1, ts, ts],
  );
  const row = await db.get<CategoryRow>('SELECT * FROM category WHERE id=?', id);
  return toCategory(row as CategoryRow);
}

// ---------------------------------------------------------------- products

interface ProductRow {
  id: string; business_id: string; category_id: string | null; name: string; sku: string | null;
  barcode: string | null; unit: string; price_minor: number; cost_minor: number; vat_rate_bp: number;
  vat_mode: string; stock_milli: number; low_stock_milli: number; track_stock: number;
  image_uri: string | null; notes: string | null; active: number; created_at: string;
  updated_at: string; deleted_at: string | null;
}

function toProduct(r: ProductRow): Product {
  return {
    id: r.id,
    businessId: r.business_id,
    categoryId: r.category_id,
    name: r.name,
    sku: r.sku,
    barcode: r.barcode,
    unit: r.unit as Unit,
    priceMinor: Number(r.price_minor),
    costMinor: Number(r.cost_minor),
    vatRateBp: Number(r.vat_rate_bp),
    vatMode: r.vat_mode as VatMode,
    stockMilli: Number(r.stock_milli),
    lowStockMilli: Number(r.low_stock_milli),
    trackStock: bool(r.track_stock),
    imageUri: r.image_uri,
    notes: r.notes,
    active: bool(r.active),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

export interface ProductQuery { businessId: string; search?: string; categoryId?: string; limit?: number; includeInactive?: boolean }

export async function listProducts(db: Database, query: ProductQuery): Promise<Product[]> {
  const where: string[] = ['business_id = ?', 'deleted_at IS NULL'];
  const params: (string | number)[] = [query.businessId];
  if (!query.includeInactive) where.push('active = 1');
  if (query.categoryId) { where.push('category_id = ?'); params.push(query.categoryId); }
  if (query.search && query.search.trim()) {
    const term = `%${query.search.trim().toLowerCase()}%`;
    where.push('(lower(name) LIKE ? OR lower(COALESCE(sku,\'\')) LIKE ? OR COALESCE(barcode,\'\') LIKE ?)');
    params.push(term, term, `%${query.search.trim()}%`);
  }
  params.push(query.limit ?? 500);
  const rows = await db.all<ProductRow>(
    `SELECT * FROM product WHERE ${where.join(' AND ')} ORDER BY name COLLATE NOCASE LIMIT ?`, params,
  );
  return rows.map(toProduct);
}

export async function getProduct(db: Database, id: string): Promise<Product | null> {
  const row = await db.get<ProductRow>('SELECT * FROM product WHERE id = ?', id);
  return row ? toProduct(row) : null;
}

export async function findByBarcode(db: Database, businessId: string, barcode: string): Promise<Product | null> {
  const row = await db.get<ProductRow>(
    'SELECT * FROM product WHERE business_id = ? AND barcode = ? AND deleted_at IS NULL LIMIT 1', [businessId, barcode],
  );
  return row ? toProduct(row) : null;
}

export async function saveProduct(
  db: Database,
  input: Partial<Product> & { businessId: string; name: string },
): Promise<Product> {
  const ts = dt();
  if (input.id) {
    const current = await getProduct(db, input.id);
    if (!current) throw new Error('product not found');
    const next = { ...current, ...input, updatedAt: ts };
    await db.run(
      `UPDATE product SET category_id=?, name=?, sku=?, barcode=?, unit=?, price_minor=?, cost_minor=?,
        vat_rate_bp=?, vat_mode=?, stock_milli=?, low_stock_milli=?, track_stock=?, image_uri=?, notes=?,
        active=?, updated_at=? WHERE id=?`,
      [
        next.categoryId ?? null, next.name, next.sku ?? null, next.barcode ?? null, next.unit,
        next.priceMinor, next.costMinor, next.vatRateBp, next.vatMode, next.stockMilli,
        next.lowStockMilli, next.trackStock ? 1 : 0, next.imageUri ?? null, next.notes ?? null,
        next.active ? 1 : 0, ts, input.id,
      ],
    );
    if (input.stockMilli !== undefined && input.stockMilli !== current.stockMilli) {
      await db.run(
        `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, note, staff_name, created_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [uuid(), input.id, input.stockMilli - current.stockMilli, 'adjust', 'product', input.id, 'edited', null, ts],
      );
    }
    const updated = await getProduct(db, input.id);
    return updated as Product;
  }
  const id = uuid();
  const stockMilli = input.stockMilli ?? 0;
  await db.run(
    `INSERT INTO product (id, business_id, category_id, name, sku, barcode, unit, price_minor, cost_minor,
      vat_rate_bp, vat_mode, stock_milli, low_stock_milli, track_stock, image_uri, notes, active, created_at,
      updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      id, input.businessId, input.categoryId ?? null, input.name, input.sku ?? null, input.barcode ?? null,
      input.unit ?? 'pcs', input.priceMinor ?? 0, input.costMinor ?? 0, input.vatRateBp ?? 0,
      input.vatMode ?? 'inclusive', stockMilli, input.lowStockMilli ?? 0, input.trackStock === false ? 0 : 1,
      input.imageUri ?? null, input.notes ?? null, input.active === false ? 0 : 1, ts, ts,
    ],
  );
  if (stockMilli !== 0) {
    await db.run(
      `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, note, staff_name, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [uuid(), id, stockMilli, 'initial', 'product', id, null, null, ts],
    );
  }
  const created = await getProduct(db, id);
  return created as Product;
}

export async function deleteProduct(db: Database, id: string): Promise<void> {
  const ts = dt();
  await db.run('UPDATE product SET deleted_at=?, active=0, updated_at=? WHERE id=?', [ts, ts, id]);
}

export async function adjustStock(
  db: Database,
  productId: string,
  deltaMilli: number,
  reason: StockMovement['reason'],
  note?: string,
): Promise<void> {
  const ts = dt();
  await db.run('UPDATE product SET stock_milli = stock_milli + ?, updated_at = ? WHERE id = ?', [deltaMilli, ts, productId]);
  await db.run(
    `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, note, staff_name, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [uuid(), productId, deltaMilli, reason, null, null, note ?? null, null, ts],
  );
}

export async function listStockMovements(db: Database, productId: string, limit = 100): Promise<StockMovement[]> {
  const rows = await db.all<{
    id: string; product_id: string; delta_milli: number; reason: StockMovement['reason']; ref_type: string | null;
    ref_id: string | null; note: string | null; staff_name: string | null; created_at: string;
  }>('SELECT * FROM stock_movement WHERE product_id = ? ORDER BY created_at DESC LIMIT ?', [productId, limit]);
  return rows.map((r) => ({
    id: r.id, productId: r.product_id, deltaMilli: Number(r.delta_milli), reason: r.reason,
    refType: r.ref_type, refId: r.ref_id, note: r.note, staffName: r.staff_name, createdAt: r.created_at,
  }));
}

export async function lowStockProducts(db: Database, businessId: string): Promise<Product[]> {
  const rows = await db.all<ProductRow>(
    `SELECT * FROM product WHERE business_id = ? AND deleted_at IS NULL AND active = 1 AND track_stock = 1
      AND stock_milli <= low_stock_milli ORDER BY stock_milli ASC LIMIT 100`, businessId,
  );
  return rows.map(toProduct);
}

// ---------------------------------------------------------------- customers

interface CustomerRow {
  id: string; business_id: string; name: string; phone: string | null; email: string | null;
  address: string | null; notes: string | null; balance_minor: number; credit_limit_minor: number;
  loyalty_points: number; created_at: string; updated_at: string; deleted_at: string | null;
}

function toCustomer(r: CustomerRow): Customer {
  return {
    id: r.id, businessId: r.business_id, name: r.name, phone: r.phone, email: r.email, address: r.address,
    notes: r.notes, balanceMinor: Number(r.balance_minor), creditLimitMinor: Number(r.credit_limit_minor),
    loyaltyPoints: Number(r.loyalty_points), createdAt: r.created_at, updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  };
}

export async function listCustomers(db: Database, businessId: string, search?: string): Promise<Customer[]> {
  const params: (string | number)[] = [businessId];
  let sql = 'SELECT * FROM customer WHERE business_id = ? AND deleted_at IS NULL';
  if (search && search.trim()) {
    sql += ' AND (lower(name) LIKE ? OR COALESCE(phone,\'\') LIKE ?)';
    const term = `%${search.trim().toLowerCase()}%`;
    params.push(term, `%${search.trim()}%`);
  }
  sql += ' ORDER BY (balance_minor > 0) DESC, balance_minor DESC, name COLLATE NOCASE LIMIT 500';
  const rows = await db.all<CustomerRow>(sql, params);
  return rows.map(toCustomer);
}

export async function getCustomer(db: Database, id: string): Promise<Customer | null> {
  const row = await db.get<CustomerRow>('SELECT * FROM customer WHERE id=?', id);
  return row ? toCustomer(row) : null;
}

export async function saveCustomer(
  db: Database,
  input: Partial<Customer> & { businessId: string; name: string },
): Promise<Customer> {
  const ts = dt();
  if (input.id) {
    await db.run(
      'UPDATE customer SET name=?, phone=?, email=?, address=?, notes=?, credit_limit_minor=?, updated_at=? WHERE id=?',
      [input.name, input.phone ?? null, input.email ?? null, input.address ?? null, input.notes ?? null,
        input.creditLimitMinor ?? 0, ts, input.id],
    );
    const c = await getCustomer(db, input.id);
    return c as Customer;
  }
  const id = uuid();
  await db.run(
    `INSERT INTO customer (id, business_id, name, phone, email, address, notes, balance_minor, credit_limit_minor,
      loyalty_points, created_at, updated_at) VALUES (?,?,?,?,?,?,?,0,?,0,?,?)`,
    [id, input.businessId, input.name, input.phone ?? null, input.email ?? null, input.address ?? null,
      input.notes ?? null, input.creditLimitMinor ?? 0, ts, ts],
  );
  const created = await getCustomer(db, id);
  return created as Customer;
}

export async function deleteCustomer(db: Database, id: string): Promise<void> {
  const ts = dt();
  await db.run('UPDATE customer SET deleted_at=?, updated_at=? WHERE id=?', [ts, ts, id]);
}

export async function customerStatement(db: Database, customerId: string) {
  const sales = await db.all<{ id: string; number: string; created_at: string; total_minor: number; due_minor: number; status: string }>(
    'SELECT id, number, created_at, total_minor, due_minor, status FROM sale WHERE customer_id = ? ORDER BY created_at DESC LIMIT 100',
    customerId,
  );
  const payments = await db.all<{ id: string; created_at: string; amount_minor: number; method: string; note: string | null }>(
    'SELECT id, created_at, amount_minor, method, note FROM contact_payment WHERE customer_id = ? AND direction = \'in\' ORDER BY created_at DESC LIMIT 100',
    customerId,
  );
  return {
    sales: sales.map((s) => ({ id: s.id, number: s.number, createdAt: s.created_at, totalMinor: Number(s.total_minor), dueMinor: Number(s.due_minor), status: s.status })),
    payments: payments.map((p) => ({ id: p.id, createdAt: p.created_at, amountMinor: Number(p.amount_minor), method: p.method, note: p.note })),
  };
}

export async function recordCustomerPayment(
  db: Database,
  input: { businessId: string; customerId: string; amountMinor: number; method: PaymentMethod; note?: string },
): Promise<void> {
  const ts = dt();
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO contact_payment (id, business_id, customer_id, supplier_id, direction, amount_minor, method, note, created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [uuid(), input.businessId, input.customerId, null, 'in', input.amountMinor, input.method, input.note ?? null, ts],
    );
    await tx.run('UPDATE customer SET balance_minor = balance_minor - ?, updated_at = ? WHERE id = ?', [
      input.amountMinor, ts, input.customerId,
    ]);
    // Apply the payment to the oldest outstanding bills so dues age correctly.
    let remaining = input.amountMinor;
    const dues = await tx.all<{ id: string; due_minor: number }>(
      `SELECT id, due_minor FROM sale WHERE customer_id = ? AND due_minor > 0 AND status IN ('credit','partial')
       ORDER BY created_at ASC`, input.customerId,
    );
    for (const d of dues) {
      if (remaining <= 0) break;
      const apply = Math.min(remaining, Number(d.due_minor));
      await tx.run('UPDATE sale SET due_minor = due_minor - ?, paid_minor = paid_minor + ?, updated_at = ? WHERE id = ?', [
        apply, apply, ts, d.id,
      ]);
      await tx.run(
        'UPDATE sale SET status = CASE WHEN due_minor <= 0 THEN \'paid\' ELSE \'partial\' END WHERE id = ?', d.id,
      );
      remaining -= apply;
    }
  });
}

// ---------------------------------------------------------------- sales

interface SaleRow {
  id: string; number: string; business_id: string; customer_id: string | null; customer_name: string | null;
  status: string; subtotal_minor: number; discount_minor: number; charge_minor: number; vat_minor: number;
  total_minor: number; paid_minor: number; due_minor: number; cost_minor: number; note: string | null;
  staff_name: string | null; created_at: string; updated_at: string;
}

function toSale(r: SaleRow): Sale {
  return {
    id: r.id, number: r.number, businessId: r.business_id, customerId: r.customer_id, customerName: r.customer_name,
    status: r.status as SaleStatus, subtotalMinor: Number(r.subtotal_minor), discountMinor: Number(r.discount_minor),
    chargeMinor: Number(r.charge_minor), vatMinor: Number(r.vat_minor), totalMinor: Number(r.total_minor),
    paidMinor: Number(r.paid_minor), dueMinor: Number(r.due_minor), costMinor: Number(r.cost_minor),
    note: r.note, staffName: r.staff_name, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

export async function listSales(
  db: Database,
  params: { businessId: string; from?: string; to?: string; status?: SaleStatus[]; customerId?: string; limit?: number },
): Promise<Sale[]> {
  const where = ['business_id = ?'];
  const args: (string | number)[] = [params.businessId];
  if (params.from) { where.push('created_at >= ?'); args.push(params.from); }
  if (params.to) { where.push('created_at <= ?'); args.push(params.to); }
  if (params.customerId) { where.push('customer_id = ?'); args.push(params.customerId); }
  if (params.status?.length) {
    where.push(`status IN (${params.status.map(() => '?').join(',')})`);
    args.push(...params.status);
  }
  args.push(params.limit ?? 200);
  const rows = await db.all<SaleRow>(
    `SELECT * FROM sale WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT ?`, args,
  );
  return rows.map(toSale);
}

export async function getSale(db: Database, id: string): Promise<Sale | null> {
  const row = await db.get<SaleRow>('SELECT * FROM sale WHERE id = ?', id);
  if (!row) return null;
  const sale = toSale(row);
  const items = await db.all<{
    id: string; sale_id: string; product_id: string | null; name_snapshot: string; unit: string; qty_milli: number;
    unit_price_minor: number; discount_minor: number; vat_rate_bp: number; vat_mode: string;
    line_total_minor: number; vat_minor: number; note: string | null; sort_order: number;
  }>('SELECT * FROM sale_item WHERE sale_id = ? ORDER BY sort_order', id);
  const payments = await db.all<{
    id: string; sale_id: string; method: string; amount_minor: number; tendered_minor: number | null;
    reference: string | null; received_at: string;
  }>('SELECT * FROM payment WHERE sale_id = ? ORDER BY received_at', id);
  sale.items = items.map((i): SaleItem => ({
    id: i.id, saleId: i.sale_id, productId: i.product_id, nameSnapshot: i.name_snapshot, unit: i.unit as Unit,
    qtyMilli: Number(i.qty_milli), unitPriceMinor: Number(i.unit_price_minor),
    discountMinor: Number(i.discount_minor), vatRateBp: Number(i.vat_rate_bp), vatMode: i.vat_mode as VatMode,
    lineTotalMinor: Number(i.line_total_minor), vatMinor: Number(i.vat_minor), note: i.note,
    sortOrder: Number(i.sort_order),
  }));
  sale.payments = payments.map((p): Payment => ({
    id: p.id, saleId: p.sale_id, method: p.method as PaymentMethod, amountMinor: Number(p.amount_minor),
    tenderedMinor: p.tendered_minor === null ? null : Number(p.tendered_minor), reference: p.reference,
    receivedAt: p.received_at,
  }));
  return sale;
}

export interface CreateSaleInput {
  businessId: string;
  customerId?: string | null;
  lines: CartLine[];
  billDiscountMinor: number;
  chargeMinor: number;
  chargeVatRateBp?: number;
  note?: string;
  staffName?: string;
  payments: { method: PaymentMethod; amountMinor: number; tenderedMinor?: number; reference?: string }[];
  status?: 'paid' | 'partial' | 'credit';
  loyaltyRedeemPoints?: number;
  createdAt?: string;
}

/** One SQLite transaction: sale + items + payments + stock + customer balance. */
export async function createSale(db: Database, input: CreateSaleInput): Promise<Sale> {
  const totals = computeCart({
    lines: input.lines,
    billDiscountMinor: input.billDiscountMinor,
    chargeMinor: input.chargeMinor,
    chargeVatRateBp: input.chargeVatRateBp,
  });
  const paid = input.payments.reduce((s, p) => s + p.amountMinor, 0);
  const due = Math.max(0, totals.totalMinor - paid);
  const status: SaleStatus = due <= 0 ? 'paid' : paid > 0 ? 'partial' : 'credit';
  const ts = input.createdAt ?? dt();

  return db.transaction(async (tx) => {
    const id = uuid();
    const { number } = await takeBillNumber(tx, input.businessId);
    let customerName: string | null = null;
    if (input.customerId) {
      const c = await tx.get<{ name: string }>('SELECT name FROM customer WHERE id=?', input.customerId);
      customerName = c?.name ?? null;
    }
    await tx.run(
      `INSERT INTO sale (id, number, business_id, customer_id, customer_name, status, subtotal_minor, discount_minor,
        charge_minor, vat_minor, total_minor, paid_minor, due_minor, cost_minor, note, staff_name, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, number, input.businessId, input.customerId ?? null, customerName, status, totals.subtotalMinor,
        totals.discountMinor, totals.chargeMinor, totals.vatMinor, totals.totalMinor, paid, due, totals.costMinor,
        input.note ?? null, input.staffName ?? null, ts, ts],
    );

    for (let i = 0; i < input.lines.length; i += 1) {
      const line = input.lines[i];
      const computed = totals.computed[i];
      await tx.run(
        `INSERT INTO sale_item (id, sale_id, product_id, name_snapshot, unit, qty_milli, unit_price_minor,
          discount_minor, vat_rate_bp, vat_mode, line_total_minor, vat_minor, note, sort_order)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [uuid(), id, line.productId ?? null, line.name, line.unit, line.qtyMilli, line.unitPriceMinor,
          computed.discountMinor, line.vatRateBp, line.vatMode, computed.totalMinor, computed.vatMinor,
          line.note ?? null, i],
      );
      if (line.productId) {
        await tx.run('UPDATE product SET stock_milli = stock_milli - ?, updated_at = ? WHERE id = ? AND track_stock = 1',
          [line.qtyMilli, ts, line.productId]);
        await tx.run(
          `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, note, staff_name, created_at)
           VALUES (?,?,?,?,?,?,?,?,?)`,
          [uuid(), line.productId, -line.qtyMilli, 'sale', 'sale', id, number, input.staffName ?? null, ts],
        );
      }
    }

    for (const p of input.payments) {
      await tx.run(
        `INSERT INTO payment (id, sale_id, method, amount_minor, tendered_minor, reference, received_at)
         VALUES (?,?,?,?,?,?,?)`,
        [uuid(), id, p.method, p.amountMinor, p.tenderedMinor ?? null, p.reference ?? null, ts],
      );
    }

    if (due > 0) {
      if (!input.customerId) throw new Error('A credit bill needs a customer');
      await tx.run('UPDATE customer SET balance_minor = balance_minor + ?, updated_at = ? WHERE id = ?', [
        due, ts, input.customerId,
      ]);
    }
    if (input.loyaltyRedeemPoints && input.customerId) {
      await tx.run('UPDATE customer SET loyalty_points = MAX(0, loyalty_points - ?), updated_at=? WHERE id=?',
        [input.loyaltyRedeemPoints, ts, input.customerId]);
    }

    const created = await getSale(tx, id);
    return created as Sale;
  });
}

export async function voidSale(db: Database, saleId: string, reason: string): Promise<void> {
  const ts = dt();
  await db.transaction(async (tx) => {
    const sale = await getSale(tx, saleId);
    if (!sale || sale.status === 'void') return;
    await tx.run('UPDATE sale SET status=\'void\', note=COALESCE(note,\'\')||?, updated_at=? WHERE id=?',
      [` [void: ${reason}]`, ts, saleId]);
    for (const item of sale.items ?? []) {
      if (item.productId) {
        await tx.run('UPDATE product SET stock_milli = stock_milli + ? WHERE id = ?', [item.qtyMilli, item.productId]);
        await tx.run(
          `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, note, staff_name, created_at)
           VALUES (?,?,?,?,?,?,?,?,?)`,
          [uuid(), item.productId, item.qtyMilli, 'return', 'void', saleId, reason, null, ts],
        );
      }
    }
    if (sale.dueMinor > 0 && sale.customerId) {
      await tx.run('UPDATE customer SET balance_minor = balance_minor - ?, updated_at=? WHERE id=?',
        [sale.dueMinor, ts, sale.customerId]);
    }
  });
}

/** Full or partial return: restores stock and reduces the customer's dues. */
export async function createReturn(
  db: Database,
  input: { saleId: string; items: { saleItemId: string; qtyMilli: number }[]; reason: string },
): Promise<{ creditMinor: number }> {
  const ts = dt();
  return db.transaction(async (tx) => {
    const sale = await getSale(tx, input.saleId);
    if (!sale) throw new Error('sale not found');
    let credit = 0;
    const id = uuid();
    const { number } = await takeBillNumber(tx, sale.businessId);
    const returnItems = [];
    for (const sel of input.items) {
      const item = sale.items?.find((i) => i.id === sel.saleItemId);
      if (!item || sel.qtyMilli <= 0) continue;
      const share = Math.round((item.lineTotalMinor * sel.qtyMilli) / item.qtyMilli);
      credit += share;
      returnItems.push({ item, share, qty: sel.qtyMilli });
      if (item.productId) {
        await tx.run('UPDATE product SET stock_milli = stock_milli + ? WHERE id = ?', [sel.qtyMilli, item.productId]);
        await tx.run(
          `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, note, staff_name, created_at)
           VALUES (?,?,?,?,?,?,?,?,?)`,
          [uuid(), item.productId, sel.qtyMilli, 'return', 'return', id, number, null, ts],
        );
      }
    }
    await tx.run(
      `INSERT INTO sale (id, number, business_id, customer_id, customer_name, status, subtotal_minor, discount_minor,
        charge_minor, vat_minor, total_minor, paid_minor, due_minor, cost_minor, note, staff_name, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, number, sale.businessId, sale.customerId ?? null, sale.customerName ?? null, 'returned', -credit, 0, 0, 0, -credit,
        -credit, 0, 0, `Return of ${sale.number}: ${input.reason}`, sale.staffName ?? null, ts, ts],
    );
    for (const r of returnItems) {
      await tx.run(
        `INSERT INTO sale_item (id, sale_id, product_id, name_snapshot, unit, qty_milli, unit_price_minor,
          discount_minor, vat_rate_bp, vat_mode, line_total_minor, vat_minor, note, sort_order)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [uuid(), id, r.item.productId ?? null, r.item.nameSnapshot, r.item.unit, r.qty, r.item.unitPriceMinor, 0,
          r.item.vatRateBp, r.item.vatMode, -r.share, 0, input.reason, 0],
      );
    }
    if (sale.customerId) {
      await tx.run('UPDATE customer SET balance_minor = balance_minor - ?, updated_at=? WHERE id=?',
        [credit, ts, sale.customerId]);
    }
    return { creditMinor: credit };
  });
}

// ---------------------------------------------------------------- expenses & day book

export async function listExpenses(db: Database, businessId: string, from: string, to: string): Promise<Expense[]> {
  const rows = await db.all<{
    id: string; business_id: string; category: string; amount_minor: number; note: string | null;
    expense_date: string; created_at: string;
  }>('SELECT * FROM expense WHERE business_id=? AND expense_date >= ? AND expense_date <= ? ORDER BY expense_date DESC',
    [businessId, from, to]);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, category: r.category, amountMinor: Number(r.amount_minor),
    note: r.note, expenseDate: r.expense_date, createdAt: r.created_at,
  }));
}

export async function addExpense(
  db: Database, input: { businessId: string; category: string; amountMinor: number; note?: string; expenseDate: string },
): Promise<void> {
  await db.run(
    'INSERT INTO expense (id, business_id, category, amount_minor, note, expense_date, created_at) VALUES (?,?,?,?,?,?,?)',
    [uuid(), input.businessId, input.category, input.amountMinor, input.note ?? null, input.expenseDate, dt()],
  );
}

export async function deleteExpense(db: Database, id: string): Promise<void> {
  await db.run('DELETE FROM expense WHERE id = ?', id);
}

export interface DaySummary {
  salesCount: number;
  revenueMinor: number;
  vatMinor: number;
  discountMinor: number;
  costMinor: number;
  collectedMinor: number;
  creditGivenMinor: number;
  expenseMinor: number;
  byMethod: Record<string, number>;
  refundMinor: number;
}

export async function daySummary(db: Database, businessId: string, from: string, to: string): Promise<DaySummary> {
  const totals = await db.get<{
    count: number; revenue: number; vat: number; discount: number; cost: number; collected: number;
    due: number;
  }>(
    `SELECT COUNT(*) as count, COALESCE(SUM(total_minor),0) as revenue, COALESCE(SUM(vat_minor),0) as vat,
      COALESCE(SUM(discount_minor),0) as discount, COALESCE(SUM(cost_minor),0) as cost,
      COALESCE(SUM(paid_minor),0) as collected, COALESCE(SUM(due_minor),0) as due
     FROM sale WHERE business_id = ? AND created_at BETWEEN ? AND ? AND status NOT IN ('void','held','estimate','returned')`,
    [businessId, from, to],
  );
  const refund = await db.get<{ refund: number }>(
    `SELECT COALESCE(SUM(-total_minor),0) as refund FROM sale WHERE business_id=? AND created_at BETWEEN ? AND ?
      AND status = 'returned'`, [businessId, from, to],
  );
  const byMethodRows = await db.all<{ method: string; total: number }>(
    `SELECT p.method as method, COALESCE(SUM(p.amount_minor),0) as total FROM payment p
     JOIN sale s ON s.id = p.sale_id WHERE s.business_id = ? AND s.created_at BETWEEN ? AND ?
     AND s.status NOT IN ('void','held','estimate') GROUP BY p.method`, [businessId, from, to],
  );
  const custPay = await db.all<{ method: string; total: number }>(
    `SELECT method, COALESCE(SUM(amount_minor),0) as total FROM contact_payment
     WHERE business_id=? AND direction='in' AND created_at BETWEEN ? AND ? GROUP BY method`, [businessId, from, to],
  );
  const exp = await db.get<{ total: number }>(
    'SELECT COALESCE(SUM(amount_minor),0) as total FROM expense WHERE business_id=? AND expense_date BETWEEN ? AND ?',
    [businessId, from.slice(0, 10), to.slice(0, 10)],
  );
  const byMethod: Record<string, number> = {};
  for (const row of byMethodRows) byMethod[row.method] = Number(row.total);
  for (const row of custPay) byMethod[row.method] = (byMethod[row.method] ?? 0) + Number(row.total);
  return {
    salesCount: Number(totals?.count ?? 0),
    revenueMinor: Number(totals?.revenue ?? 0),
    vatMinor: Number(totals?.vat ?? 0),
    discountMinor: Number(totals?.discount ?? 0),
    costMinor: Number(totals?.cost ?? 0),
    collectedMinor: Number(totals?.collected ?? 0) + custPay.reduce((s, r) => s + Number(r.total), 0),
    creditGivenMinor: Number(totals?.due ?? 0),
    expenseMinor: Number(exp?.total ?? 0),
    byMethod,
    refundMinor: Number(refund?.refund ?? 0),
  };
}

export async function duesSummary(db: Database, businessId: string) {
  const row = await db.get<{ total: number; customers: number }>(
    `SELECT COALESCE(SUM(balance_minor),0) as total, COUNT(*) as customers FROM customer
     WHERE business_id = ? AND deleted_at IS NULL AND balance_minor > 0`, businessId,
  );
  return { totalMinor: Number(row?.total ?? 0), customerCount: Number(row?.customers ?? 0) };
}

// ---------------------------------------------------------------- suppliers

export async function listSuppliers(db: Database, businessId: string): Promise<Supplier[]> {
  const rows = await db.all<{
    id: string; business_id: string; name: string; phone: string | null; email: string | null;
    address: string | null; balance_minor: number; notes: string | null; created_at: string;
    updated_at: string; deleted_at: string | null;
  }>('SELECT * FROM supplier WHERE business_id=? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, name: r.name, phone: r.phone, email: r.email, address: r.address,
    balanceMinor: Number(r.balance_minor), notes: r.notes, createdAt: r.created_at, updatedAt: r.updated_at,
    deletedAt: r.deleted_at,
  }));
}

export async function saveSupplier(db: Database, input: Partial<Supplier> & { businessId: string; name: string }): Promise<Supplier> {
  const ts = dt();
  if (input.id) {
    await db.run('UPDATE supplier SET name=?, phone=?, email=?, address=?, notes=?, updated_at=? WHERE id=?',
      [input.name, input.phone ?? null, input.email ?? null, input.address ?? null, input.notes ?? null, ts, input.id]);
  } else {
    await db.run(
      'INSERT INTO supplier (id, business_id, name, phone, email, address, balance_minor, notes, created_at, updated_at) VALUES (?,?,?,?,?,?,0,?,?,?)',
      [uuid(), input.businessId, input.name, input.phone ?? null, input.email ?? null, input.address ?? null,
        input.notes ?? null, ts, ts],
    );
  }
  const list = await listSuppliers(db, input.businessId);
  return list.find((s) => s.id === input.id) ?? list[0];
}

export async function recordSupplierPayment(
  db: Database, input: { businessId: string; supplierId: string; amountMinor: number; note?: string },
): Promise<void> {
  const ts = dt();
  await db.run(
    `INSERT INTO contact_payment (id, business_id, customer_id, supplier_id, direction, amount_minor, method, note, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [uuid(), input.businessId, null, input.supplierId, 'out', input.amountMinor, 'cash', input.note ?? null, ts],
  );
  await db.run('UPDATE supplier SET balance_minor = balance_minor - ?, updated_at=? WHERE id=?',
    [input.amountMinor, ts, input.supplierId]);
}

// ---------------------------------------------------------------- held bills

export async function listHeldBills(db: Database, businessId: string): Promise<HeldBill[]> {
  const rows = await db.all<{ id: string; business_id: string; label: string | null; cart_json: string; created_at: string }>(
    'SELECT * FROM held_bill WHERE business_id=? ORDER BY created_at DESC', businessId,
  );
  return rows.map((r) => ({ id: r.id, businessId: r.business_id, label: r.label, cartJson: r.cart_json, createdAt: r.created_at }));
}

export async function holdBill(db: Database, businessId: string, label: string, cartJson: string): Promise<string> {
  const id = uuid();
  await db.run('INSERT INTO held_bill (id, business_id, label, cart_json, created_at) VALUES (?,?,?,?,?)',
    [id, businessId, label, cartJson, dt()]);
  return id;
}

export async function deleteHeldBill(db: Database, id: string): Promise<void> {
  await db.run('DELETE FROM held_bill WHERE id = ?', id);
}

// ---------------------------------------------------------------- activity & sync

export async function logActivity(db: Database, businessId: string, action: string, detail?: string): Promise<void> {
  await db.run('INSERT INTO activity_log (id, business_id, action, detail, created_at) VALUES (?,?,?,?,?)',
    [uuid(), businessId, action, detail ?? null, dt()]);
}

export async function listActivity(db: Database, businessId: string, limit = 100) {
  const rows = await db.all<{ id: string; business_id: string; action: string; detail: string | null; created_at: string }>(
    'SELECT * FROM activity_log WHERE business_id=? ORDER BY created_at DESC LIMIT ?', [businessId, limit],
  );
  return rows.map((r) => ({ id: r.id, businessId: r.business_id, action: r.action, detail: r.detail, createdAt: r.created_at }));
}

export async function enqueueSync(
  db: Database, entity: string, entityId: string, op: 'create' | 'update' | 'delete', payload: unknown,
): Promise<void> {
  await db.run(
    'INSERT INTO sync_queue (id, entity, entity_id, op, payload_json, created_at, attempts) VALUES (?,?,?,?,?,?,0)',
    [uuid(), entity, entityId, op, JSON.stringify(payload), dt()],
  );
}

export async function pendingSyncCount(db: Database): Promise<number> {
  const row = await db.get<{ n: number }>('SELECT COUNT(*) as n FROM sync_queue');
  return Number(row?.n ?? 0);
}

// ---------------------------------------------------------------- reports

export interface TopProduct { productId: string | null; name: string; qtyMilli: number; revenueMinor: number; profitMinor: number }

export async function topProducts(db: Database, businessId: string, from: string, to: string, limit = 10): Promise<TopProduct[]> {
  const rows = await db.all<{ product_id: string | null; name: string; qty: number; revenue: number; cost: number }>(
    `SELECT si.product_id as product_id, si.name_snapshot as name, SUM(si.qty_milli) as qty,
       SUM(si.line_total_minor) as revenue, SUM(si.qty_milli * COALESCE(p.cost_minor,0))/1000.0 as cost
     FROM sale_item si JOIN sale s ON s.id = si.sale_id
     LEFT JOIN product p ON p.id = si.product_id
     WHERE s.business_id = ? AND s.created_at BETWEEN ? AND ? AND s.status NOT IN ('void','held','estimate')
     GROUP BY si.product_id, si.name_snapshot ORDER BY revenue DESC LIMIT ?`,
    [businessId, from, to, limit],
  );
  return rows.map((r) => ({
    productId: r.product_id, name: r.name, qtyMilli: Number(r.qty), revenueMinor: Number(r.revenue),
    profitMinor: Number(r.revenue) - Math.round(Number(r.cost)),
  }));
}

export async function salesTrend(db: Database, businessId: string, from: string, to: string) {
  const rows = await db.all<{ day: string; total: number; count: number; vat: number }>(
    `SELECT substr(created_at,1,10) as day, COALESCE(SUM(total_minor),0) as total, COUNT(*) as count,
       COALESCE(SUM(vat_minor),0) as vat
     FROM sale WHERE business_id=? AND created_at BETWEEN ? AND ? AND status NOT IN ('void','held','estimate','returned')
     GROUP BY day ORDER BY day`, [businessId, from, to],
  );
  return rows.map((r) => ({ day: r.day, totalMinor: Number(r.total), count: Number(r.count), vatMinor: Number(r.vat) }));
}

export async function stockValue(db: Database, businessId: string) {
  const row = await db.get<{ cost: number; retail: number; items: number }>(
    `SELECT COALESCE(SUM(stock_milli * cost_minor)/1000,0) as cost,
       COALESCE(SUM(stock_milli * price_minor)/1000,0) as retail, COUNT(*) as items
     FROM product WHERE business_id=? AND deleted_at IS NULL AND track_stock=1 AND active=1`, businessId,
  );
  return { costMinor: Math.round(Number(row?.cost ?? 0)), retailMinor: Math.round(Number(row?.retail ?? 0)), itemCount: Number(row?.items ?? 0) };
}

export async function agingBuckets(db: Database, businessId: string) {
  const rows = await db.all<{ id: string; number: string; customer_name: string | null; due_minor: number; created_at: string }>(
    `SELECT id, number, customer_name, due_minor, created_at FROM sale WHERE business_id=? AND due_minor > 0
     AND status IN ('credit','partial') ORDER BY created_at ASC`, businessId,
  );
  const now = Date.now();
  const buckets = { current: 0, d1_7: 0, d8_30: 0, d30plus: 0 };
  for (const r of rows) {
    const days = Math.floor((now - new Date(r.created_at).getTime()) / 86_400_000);
    const amt = Number(r.due_minor);
    if (days <= 0) buckets.current += amt;
    else if (days <= 7) buckets.d1_7 += amt;
    else if (days <= 30) buckets.d8_30 += amt;
    else buckets.d30plus += amt;
  }
  return buckets;
}

export async function customerDues(db: Database, businessId: string) {
  const rows = await db.all<{ id: string; name: string; phone: string | null; balance_minor: number; last: string | null; bills: number }>(
    `SELECT c.id, c.name, c.phone, c.balance_minor,
       MAX(s.created_at) as last, COUNT(s.id) as bills
     FROM customer c LEFT JOIN sale s ON s.customer_id = c.id AND s.due_minor > 0
     WHERE c.business_id=? AND c.deleted_at IS NULL AND c.balance_minor > 0
     GROUP BY c.id ORDER BY c.balance_minor DESC`, businessId,
  );
  return rows.map((r) => ({
    id: r.id, name: r.name, phone: r.phone, balanceMinor: Number(r.balance_minor), lastSaleAt: r.last,
    openBills: Number(r.bills),
  }));
}
