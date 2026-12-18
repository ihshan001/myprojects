/**
 * repositories/procurement.ts — suppliers, purchase orders and receiving.
 *
 * Receiving stock is the only write here that touches inventory: it updates
 * product stock, writes a stock_movement ledger row and bumps the supplier
 * balance, all inside one transaction. Partial receiving is supported because
 * shops routinely get deliveries short.
 */
import type { Database } from '../index';
import type { PurchaseItem, PurchaseOrder, PurchaseStatus, Supplier, Unit } from '../../core/types';
import { nowIso, uuid } from '../../lib/format';

const bool = (v: unknown) => Number(v) === 1;
const dt = () => nowIso();

// ------------------------------------------------------------------ supplier

interface SupplierRow {
  id: string; name: string; phone: string | null; email: string | null; address: string | null;
  balance_minor: number; notes: string | null; contact_name: string | null;
  tax_number: string | null; payment_terms: number | null; category: string | null; created_at: string;
}
const toSupplier = (r: SupplierRow): Supplier => ({
  id: r.id, businessId: '', name: r.name, phone: r.phone, email: r.email, address: r.address,
  balanceMinor: Number(r.balance_minor), notes: r.notes,
  contactName: r.contact_name, taxNumber: r.tax_number,
  paymentTerms: Number(r.payment_terms ?? 0), category: r.category, createdAt: r.created_at,
} as Supplier);

export async function listSuppliers(db: Database, businessId: string, query?: string): Promise<Supplier[]> {
  const where = ['business_id = ?', 'deleted_at IS NULL'];
  const params: (string | number)[] = [businessId];
  if (query && query.trim()) {
    where.push('(lower(name) LIKE ? OR lower(COALESCE(phone,\'\')) LIKE ? OR lower(COALESCE(contact_name,\'\')) LIKE ?)');
    const q = `%${query.trim().toLowerCase()}%`;
    params.push(q, q, q);
  }
  const rows = await db.all<SupplierRow>(
    `SELECT * FROM supplier WHERE ${where.join(' AND ')} ORDER BY name COLLATE NOCASE`, params,
  );
  return rows.map(toSupplier);
}

export async function getSupplier(db: Database, id: string): Promise<Supplier | null> {
  const row = await db.get<SupplierRow>('SELECT * FROM supplier WHERE id = ?', id);
  return row ? toSupplier(row) : null;
}

export async function saveSupplier(
  db: Database,
  input: Partial<Supplier> & { businessId: string; name: string },
): Promise<Supplier> {
  const ts = dt();
  if (input.id) {
    await db.run(
      `UPDATE supplier SET name=?, phone=?, email=?, address=?, notes=?, contact_name=?,
        tax_number=?, payment_terms=?, category=?, updated_at=? WHERE id=?`,
      [input.name, input.phone ?? null, input.email ?? null, input.address ?? null,
        input.notes ?? null, input.contactName ?? null, input.taxNumber ?? null,
        input.paymentTerms ?? 0, input.category ?? null, ts, input.id],
    );
    return (await getSupplier(db, input.id))!;
  }
  const id = uuid();
  await db.run(
    `INSERT INTO supplier (id, business_id, name, phone, email, address, balance_minor, notes,
      contact_name, tax_number, payment_terms, category, created_at, updated_at)
     VALUES (?,?,?,?,?,?,0,?,?,?,?,?,?,?)`,
    [id, input.businessId, input.name, input.phone ?? null, input.email ?? null, input.address ?? null,
      input.notes ?? null, input.contactName ?? null, input.taxNumber ?? null,
      input.paymentTerms ?? 0, input.category ?? null, ts, ts],
  );
  return (await getSupplier(db, id))!;
}

export async function deleteSupplier(db: Database, id: string): Promise<void> {
  await db.run('UPDATE supplier SET deleted_at = ?, updated_at = ? WHERE id = ?', [dt(), dt(), id]);
}

/** Money paid to a supplier; reduces what we owe them. */
export async function paySupplier(
  db: Database,
  input: { businessId: string; supplierId: string; amountMinor: number; method: string; note?: string },
): Promise<void> {
  const ts = dt();
  await db.transaction(async (tx) => {
    await tx.run('UPDATE supplier SET balance_minor = balance_minor - ?, updated_at = ? WHERE id = ?',
      [input.amountMinor, ts, input.supplierId]);
    await tx.run(
      `INSERT INTO contact_payment (id, business_id, supplier_id, direction, method, amount_minor, note, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      [uuid(), input.businessId, input.supplierId, 'out', input.method, input.amountMinor,
        input.note ?? null, ts],
    );
  });
}

// ------------------------------------------------------------ purchase order

interface PurchaseRow {
  id: string; business_id: string; supplier_id: string | null; supplier_name: string | null;
  number: string; status: string; ordered_at: string | null; expected_at: string | null;
  received_at: string | null; subtotal_minor: number; discount_minor: number; vat_minor: number;
  total_minor: number; paid_minor: number; due_minor: number; note: string | null;
  staff_name: string | null; created_at: string; updated_at: string;
}
const toOrder = (r: PurchaseRow): PurchaseOrder => ({
  id: r.id, businessId: r.business_id, supplierId: r.supplier_id, supplierName: r.supplier_name,
  number: r.number, status: r.status as PurchaseStatus, orderedAt: r.ordered_at,
  expectedAt: r.expected_at, receivedAt: r.received_at, subtotalMinor: Number(r.subtotal_minor),
  discountMinor: Number(r.discount_minor), vatMinor: Number(r.vat_minor),
  totalMinor: Number(r.total_minor), paidMinor: Number(r.paid_minor), dueMinor: Number(r.due_minor),
  note: r.note, staffName: r.staff_name, createdAt: r.created_at, updatedAt: r.updated_at,
});

export async function listPurchaseOrders(
  db: Database,
  businessId: string,
  opts: { status?: PurchaseStatus; supplierId?: string } = {},
): Promise<PurchaseOrder[]> {
  const where = ['business_id = ?', 'deleted_at IS NULL'];
  const params: (string | number)[] = [businessId];
  if (opts.status) { where.push('status = ?'); params.push(opts.status); }
  if (opts.supplierId) { where.push('supplier_id = ?'); params.push(opts.supplierId); }
  const rows = await db.all<PurchaseRow>(
    `SELECT * FROM purchase_order WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 500`, params,
  );
  return rows.map(toOrder);
}

export async function getPurchaseOrder(db: Database, id: string): Promise<PurchaseOrder | null> {
  const row = await db.get<PurchaseRow>('SELECT * FROM purchase_order WHERE id = ?', id);
  return row ? toOrder(row) : null;
}

export async function getPurchaseItems(db: Database, purchaseId: string): Promise<PurchaseItem[]> {
  const rows = await db.all<{
    id: string; purchase_id: string; product_id: string | null; name: string; unit: string;
    qty_milli: number; received_milli: number; unit_cost_minor: number; vat_rate_bp: number;
    line_total_minor: number; sort_order: number;
  }>('SELECT * FROM purchase_item WHERE purchase_id = ? ORDER BY sort_order', purchaseId);
  return rows.map((r) => ({
    id: r.id, purchaseId: r.purchase_id, productId: r.product_id, name: r.name,
    unit: r.unit as Unit, qtyMilli: Number(r.qty_milli), receivedMilli: Number(r.received_milli),
    unitCostMinor: Number(r.unit_cost_minor), vatRateBp: Number(r.vat_rate_bp),
    lineTotalMinor: Number(r.line_total_minor), sortOrder: Number(r.sort_order),
  }));
}

async function nextPoNumber(tx: Database, businessId: string): Promise<string> {
  const row = await tx.get<{ n: number }>(
    "SELECT COUNT(*) AS n FROM purchase_order WHERE business_id = ?", businessId,
  );
  return `PO-${String((row?.n ?? 0) + 1).padStart(4, '0')}`;
}

export interface PurchaseDraft {
  businessId: string;
  supplierId?: string | null;
  supplierName?: string | null;
  expectedAt?: string | null;
  note?: string | null;
  /** Create as 'ordered' rather than a draft. */
  status?: 'draft' | 'ordered';
  items: { productId?: string | null; name: string; unit?: Unit; qtyMilli: number; unitCostMinor: number; vatRateBp?: number }[];
}

export async function createPurchaseOrder(db: Database, input: PurchaseDraft): Promise<PurchaseOrder> {
  const ts = dt();
  return db.transaction(async (tx) => {
    const id = uuid();
    const number = await nextPoNumber(tx, input.businessId);
    const subtotal = input.items.reduce((s, i) => s + Math.round((i.unitCostMinor * i.qtyMilli) / 1000), 0);
    const vat = input.items.reduce(
      (s, i) => s + Math.round((Math.round((i.unitCostMinor * i.qtyMilli) / 1000) * (i.vatRateBp ?? 0)) / 10000), 0,
    );
    await tx.run(
      `INSERT INTO purchase_order (id, business_id, supplier_id, supplier_name, number, status,
        ordered_at, expected_at, subtotal_minor, vat_minor, total_minor, due_minor, note, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, input.businessId, input.supplierId ?? null, input.supplierName ?? null, number,
        input.status ?? 'draft', input.status === 'ordered' ? ts : null, input.expectedAt ?? null,
        subtotal, vat, subtotal + vat, subtotal + vat, input.note ?? null, ts, ts],
    );
    for (let i = 0; i < input.items.length; i += 1) {
      const it = input.items[i];
      const lineTotal = Math.round((it.unitCostMinor * it.qtyMilli) / 1000);
      await tx.run(
        `INSERT INTO purchase_item (id, purchase_id, product_id, name, unit, qty_milli,
          received_milli, unit_cost_minor, vat_rate_bp, line_total_minor, sort_order)
         VALUES (?,?,?,?,?,?,0,?,?,?,?)`,
        [uuid(), id, it.productId ?? null, it.name, it.unit ?? 'pcs', it.qtyMilli,
          it.unitCostMinor, it.vatRateBp ?? 0, lineTotal, i],
      );
    }
    return (await getPurchaseOrder(tx, id))!;
  });
}

export async function setPurchaseStatus(db: Database, id: string, status: PurchaseStatus): Promise<void> {
  await db.run('UPDATE purchase_order SET status = ?, ordered_at = COALESCE(ordered_at, ?), updated_at = ? WHERE id = ?',
    [status, dt(), dt(), id]);
}

/**
 * Receive (all or part of) a purchase order into stock.
 * `lines` maps purchase_item id -> quantity received now, in milli-units.
 */
export async function receivePurchase(
  db: Database,
  id: string,
  lines: { itemId: string; qtyMilli: number }[],
  staffName?: string,
): Promise<{ received: number; status: PurchaseStatus }> {
  const ts = dt();
  return db.transaction(async (tx) => {
    const order = await getPurchaseOrder(tx, id);
    if (!order) throw new Error('purchase order not found');
    const items = await getPurchaseItems(tx, id);
    let receivedCount = 0;

    for (const line of lines) {
      if (line.qtyMilli <= 0) continue;
      const item = items.find((i) => i.id === line.itemId);
      if (!item) continue;
      const remaining = item.qtyMilli - item.receivedMilli;
      const take = Math.min(line.qtyMilli, remaining);
      if (take <= 0) continue;
      receivedCount += take;
      await tx.run('UPDATE purchase_item SET received_milli = received_milli + ? WHERE id = ?', [take, item.id]);
      if (item.productId) {
        await tx.run('UPDATE product SET stock_milli = stock_milli + ?, cost_minor = ?, updated_at = ? WHERE id = ?',
          [take, item.unitCostMinor, ts, item.productId]);
        await tx.run(
          `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, note, staff_name, created_at)
           VALUES (?,?,?,?,?,?,?,?,?)`,
          [uuid(), item.productId, take, 'purchase', 'purchase', id, order.number, staffName ?? null, ts],
        );
      }
    }

    const after = await getPurchaseItems(tx, id);
    const complete = after.every((i) => i.receivedMilli >= i.qtyMilli);
    const partial = after.some((i) => i.receivedMilli > 0);
    const status: PurchaseStatus = complete ? 'received' : partial ? 'partial' : order.status;
    await tx.run('UPDATE purchase_order SET status = ?, received_at = ?, updated_at = ? WHERE id = ?',
      [status, complete ? ts : order.receivedAt, ts, id]);

    // We now owe the supplier for what arrived.
    const value = lines.reduce((s, l) => {
      const item = items.find((i) => i.id === l.itemId);
      return s + (item ? Math.round((item.unitCostMinor * Math.min(l.qtyMilli, item.qtyMilli - item.receivedMilli)) / 1000) : 0);
    }, 0);
    if (order.supplierId && value > 0) {
      await tx.run('UPDATE supplier SET balance_minor = balance_minor + ?, updated_at = ? WHERE id = ?',
        [value, ts, order.supplierId]);
    }
    return { received: receivedCount, status };
  });
}

export async function deletePurchaseOrder(db: Database, id: string): Promise<void> {
  await db.run('UPDATE purchase_order SET deleted_at = ?, updated_at = ? WHERE id = ?', [dt(), dt(), id]);
}

/** Lines still outstanding, for the receive screen. */
export async function purchaseOutstanding(db: Database, id: string): Promise<PurchaseItem[]> {
  const items = await getPurchaseItems(db, id);
  return items.filter((i) => i.receivedMilli < i.qtyMilli);
}

export { bool };
