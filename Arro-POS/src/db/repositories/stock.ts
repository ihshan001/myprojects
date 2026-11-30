/**
 * repositories/stock.ts — the stock operations a real shop runs besides selling.
 *
 * Every function that changes `product.stock_milli` also writes a
 * `stock_movement` row, so the ledger always explains the current number.
 */
import type { Database } from '../index';
import type { Batch, Serial, StockTransfer, Stocktake, StocktakeItem, Wastage } from '../../core/types';
import { nowIso, uuid } from '../../lib/format';

const dt = () => nowIso();

/** Shared helper: adjust stock and record why. */
async function adjustStock(
  tx: Database,
  input: {
    businessId: string; productId: string; deltaMilli: number; reason: string;
    refType?: string; refId?: string | null; note?: string | null; staffName?: string | null;
    at?: string;
  },
): Promise<void> {
  const ts = input.at ?? dt();
  await tx.run('UPDATE product SET stock_milli = stock_milli + ?, updated_at = ? WHERE id = ?',
    [input.deltaMilli, ts, input.productId]);
  await tx.run(
    `INSERT INTO stock_movement (id, product_id, delta_milli, reason, ref_type, ref_id, note, staff_name, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [uuid(), input.productId, input.deltaMilli, input.reason, input.refType ?? null,
      input.refId ?? null, input.note ?? null, input.staffName ?? null, ts],
  );
}

// ------------------------------------------------------------------ stocktake

export async function listStocktakes(db: Database, businessId: string): Promise<Stocktake[]> {
  const rows = await db.all<{
    id: string; business_id: string; number: string; status: string; counted_at: string | null;
    note: string | null; variance_minor: number; created_at: string;
  }>('SELECT * FROM stocktake WHERE business_id = ? ORDER BY created_at DESC', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, number: r.number, status: r.status as Stocktake['status'],
    countedAt: r.counted_at, note: r.note, varianceMinor: Number(r.variance_minor),
    createdAt: r.created_at,
  }));
}

export async function getStocktakeItems(db: Database, stocktakeId: string): Promise<StocktakeItem[]> {
  const rows = await db.all<{
    id: string; stocktake_id: string; product_id: string; name: string;
    expected_milli: number; counted_milli: number | null; variance_milli: number;
  }>('SELECT * FROM stocktake_item WHERE stocktake_id = ? ORDER BY name', stocktakeId);
  return rows.map((r) => ({
    id: r.id, stocktakeId: r.stocktake_id, productId: r.product_id, name: r.name,
    expectedMilli: Number(r.expected_milli),
    countedMilli: r.counted_milli === null ? null : Number(r.counted_milli),
    varianceMilli: Number(r.variance_milli),
  }));
}

/** Opens a count pre-filled with every stocked product's expected quantity. */
export async function openStocktake(
  db: Database, businessId: string, note?: string,
): Promise<Stocktake> {
  const ts = dt();
  return db.transaction(async (tx) => {
    const id = uuid();
    const count = await tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM stocktake WHERE business_id = ?', businessId);
    const number = `ST-${String((count?.n ?? 0) + 1).padStart(4, '0')}`;
    await tx.run(
      `INSERT INTO stocktake (id, business_id, number, status, note, variance_minor, created_at, updated_at)
       VALUES (?,?,?,'open',?,0,?,?)`,
      [id, businessId, number, note ?? null, ts, ts],
    );
    const products = await tx.all<{ id: string; name: string; stock_milli: number }>(
      'SELECT id, name, stock_milli FROM product WHERE business_id = ? AND deleted_at IS NULL AND track_stock = 1 ORDER BY name',
      businessId,
    );
    for (const p of products) {
      await tx.run(
        `INSERT INTO stocktake_item (id, stocktake_id, product_id, name, expected_milli, counted_milli, variance_milli)
         VALUES (?,?,?,?,?,NULL,0)`,
        [uuid(), id, p.id, p.name, Number(p.stock_milli)],
      );
    }
    const row = await tx.get<{
      id: string; business_id: string; number: string; status: string; counted_at: string | null;
      note: string | null; variance_minor: number; created_at: string;
    }>('SELECT * FROM stocktake WHERE id = ?', id);
    return {
      id: row!.id, businessId: row!.business_id, number: row!.number,
      status: row!.status as Stocktake['status'], countedAt: row!.counted_at, note: row!.note,
      varianceMinor: Number(row!.variance_minor), createdAt: row!.created_at,
    };
  });
}

export async function recordCount(
  db: Database, itemId: string, countedMilli: number,
): Promise<void> {
  const item = await db.get<{ expected_milli: number; stocktake_id: string }>(
    'SELECT expected_milli, stocktake_id FROM stocktake_item WHERE id = ?', itemId,
  );
  if (!item) return;
  await db.run('UPDATE stocktake_item SET counted_milli = ?, variance_milli = ? WHERE id = ?',
    [countedMilli, countedMilli - Number(item.expected_milli), itemId]);
  await db.run("UPDATE stocktake SET status = 'counted', updated_at = ? WHERE id = ? AND status = 'open'",
    [dt(), item.stocktake_id]);
}

/**
 * Applies the differences to stock. Positive variance adds, negative removes.
 * This is the only place a stocktake touches inventory.
 */
export async function postStocktake(
  db: Database, stocktakeId: string, staffName?: string,
): Promise<{ adjusted: number; varianceMilli: number }> {
  const ts = dt();
  return db.transaction(async (tx) => {
    const items = await getStocktakeItems(tx, stocktakeId);
    let adjusted = 0;
    let varianceMilli = 0;
    for (const item of items) {
      if (item.countedMilli === null || item.varianceMilli === 0) continue;
      await adjustStock(tx, {
        businessId: '', productId: item.productId, deltaMilli: item.varianceMilli,
        reason: 'stocktake', refType: 'stocktake', refId: stocktakeId, staffName, at: ts,
      });
      adjusted += 1;
      varianceMilli += item.varianceMilli;
    }
    await tx.run("UPDATE stocktake SET status = 'posted', counted_at = ?, updated_at = ? WHERE id = ?",
      [ts, ts, stocktakeId]);
    return { adjusted, varianceMilli };
  });
}

// --------------------------------------------------------------- stock transfer

export async function listTransfers(db: Database, businessId: string): Promise<StockTransfer[]> {
  const rows = await db.all<{
    id: string; business_id: string; from_place: string | null; to_place: string | null;
    note: string | null; total_items: number; status: string; created_at: string;
  }>('SELECT * FROM stock_transfer WHERE business_id = ? ORDER BY created_at DESC', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, fromPlace: r.from_place, toPlace: r.to_place,
    note: r.note, totalItems: Number(r.total_items), status: r.status as StockTransfer['status'],
    createdAt: r.created_at,
  }));
}

/** Moving stock out of this shop's count (e.g. to a second branch). */
export async function createTransfer(
  db: Database,
  input: {
    businessId: string; fromPlace?: string; toPlace?: string; note?: string;
    items: { productId: string; name: string; qtyMilli: number }[];
  },
): Promise<StockTransfer> {
  const ts = dt();
  return db.transaction(async (tx) => {
    const id = uuid();
    await tx.run(
      `INSERT INTO stock_transfer (id, business_id, from_place, to_place, note, total_items, status, created_at, updated_at)
       VALUES (?,?,?,?,?,?, 'done', ?,?)`,
      [id, input.businessId, input.fromPlace ?? null, input.toPlace ?? null, input.note ?? null,
        input.items.length, ts, ts],
    );
    for (const item of input.items) {
      await tx.run('INSERT INTO stock_transfer_item (id, transfer_id, product_id, name, qty_milli) VALUES (?,?,?,?,?)',
        [uuid(), id, item.productId, item.name, item.qtyMilli]);
      await adjustStock(tx, {
        businessId: input.businessId, productId: item.productId, deltaMilli: -item.qtyMilli,
        reason: 'transfer', refType: 'transfer', refId: id, note: input.toPlace ?? null, at: ts,
      });
    }
    const row = await tx.get<{
      id: string; business_id: string; from_place: string | null; to_place: string | null;
      note: string | null; total_items: number; status: string; created_at: string;
    }>('SELECT * FROM stock_transfer WHERE id = ?', id);
    return {
      id: row!.id, businessId: row!.business_id, fromPlace: row!.from_place, toPlace: row!.to_place,
      note: row!.note, totalItems: Number(row!.total_items),
      status: row!.status as StockTransfer['status'], createdAt: row!.created_at,
    };
  });
}

// -------------------------------------------------------------------- wastage

export async function listWastage(db: Database, businessId: string): Promise<Wastage[]> {
  const rows = await db.all<{
    id: string; business_id: string; product_id: string | null; name: string;
    qty_milli: number; cost_minor: number; reason: string | null; created_at: string;
  }>('SELECT * FROM wastage WHERE business_id = ? ORDER BY created_at DESC', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, productId: r.product_id, name: r.name,
    qtyMilli: Number(r.qty_milli), costMinor: Number(r.cost_minor), reason: r.reason,
    createdAt: r.created_at,
  }));
}

export async function recordWastage(
  db: Database,
  input: { businessId: string; productId: string; name: string; qtyMilli: number; costMinor: number; reason?: string },
): Promise<void> {
  const ts = dt();
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO wastage (id, business_id, product_id, name, qty_milli, cost_minor, reason, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      [uuid(), input.businessId, input.productId, input.name, input.qtyMilli,
        input.costMinor, input.reason ?? null, ts],
    );
    await adjustStock(tx, {
      businessId: input.businessId, productId: input.productId, deltaMilli: -input.qtyMilli,
      reason: 'wastage', refType: 'wastage', note: input.reason ?? null, at: ts,
    });
  });
}

// ---------------------------------------------------------------- batch/expiry

export async function listBatches(db: Database, businessId: string): Promise<Batch[]> {
  const rows = await db.all<{
    id: string; business_id: string; product_id: string; code: string | null;
    expiry_at: string | null; qty_milli: number; cost_minor: number; created_at: string;
  }>('SELECT * FROM batch WHERE business_id = ? ORDER BY expiry_at IS NULL, expiry_at', businessId);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, productId: r.product_id, code: r.code,
    expiryAt: r.expiry_at, qtyMilli: Number(r.qty_milli), costMinor: Number(r.cost_minor),
    createdAt: r.created_at,
  }));
}

export async function saveBatch(
  db: Database,
  input: { businessId: string; productId: string; code?: string; expiryAt?: string; qtyMilli: number; costMinor?: number },
): Promise<void> {
  await db.run(
    `INSERT INTO batch (id, business_id, product_id, code, expiry_at, qty_milli, cost_minor, created_at)
     VALUES (?,?,?,?,?,?,?,?)`,
    [uuid(), input.businessId, input.productId, input.code ?? null, input.expiryAt ?? null,
      input.qtyMilli, input.costMinor ?? 0, dt()],
  );
}

/** Batches expiring within `days`, soonest first. */
export async function expiringBatches(
  db: Database, businessId: string, days = 30,
): Promise<{ batch: Batch; productName: string; daysLeft: number }[]> {
  const rows = await db.all<{
    id: string; business_id: string; product_id: string; code: string | null;
    expiry_at: string | null; qty_milli: number; cost_minor: number; created_at: string;
    product_name: string | null;
  }>(
    `SELECT b.*, p.name AS product_name FROM batch b
     LEFT JOIN product p ON p.id = b.product_id
     WHERE b.business_id = ? AND b.expiry_at IS NOT NULL AND b.qty_milli > 0
     ORDER BY b.expiry_at`,
    businessId,
  );
  const now = Date.now();
  return rows
    .map((r) => {
      const daysLeft = Math.ceil((new Date(String(r.expiry_at)).getTime() - now) / 86_400_000);
      return {
        batch: {
          id: r.id, businessId: r.business_id, productId: r.product_id, code: r.code,
          expiryAt: r.expiry_at, qtyMilli: Number(r.qty_milli), costMinor: Number(r.cost_minor),
          createdAt: r.created_at,
        } as Batch,
        productName: r.product_name ?? '',
        daysLeft,
      };
    })
    .filter((r) => r.daysLeft <= days)
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

// ------------------------------------------------------------------- serials

export async function listSerials(
  db: Database, businessId: string, status?: Serial['status'],
): Promise<Serial[]> {
  const where = ['business_id = ?'];
  const params: (string | number)[] = [businessId];
  if (status) { where.push('status = ?'); params.push(status); }
  const rows = await db.all<{
    id: string; business_id: string; product_id: string; serial: string; status: string;
    sale_id: string | null; sold_at: string | null; created_at: string;
  }>(`SELECT * FROM serial WHERE ${where.join(' AND ')} ORDER BY created_at DESC`, params);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, productId: r.product_id, serial: r.serial,
    status: r.status as Serial['status'], saleId: r.sale_id, soldAt: r.sold_at,
    createdAt: r.created_at,
  }));
}

/**
 * Adds serial numbers to stock. Accepts a pasted list, one per line, which is
 * how shops actually receive them from a wholesaler.
 */
export async function addSerials(
  db: Database, businessId: string, productId: string, serials: string[],
): Promise<number> {
  const clean = [...new Set(serials.map((s) => s.trim()).filter(Boolean))];
  let added = 0;
  await db.transaction(async (tx) => {
    for (const serial of clean) {
      const exists = await tx.get<{ id: string }>(
        'SELECT id FROM serial WHERE business_id = ? AND serial = ?', [businessId, serial],
      );
      if (exists) continue;
      await tx.run(
        `INSERT INTO serial (id, business_id, product_id, serial, status, created_at)
         VALUES (?,?,?,?,'in_stock',?)`,
        [uuid(), businessId, productId, serial, dt()],
      );
      added += 1;
    }
  });
  return added;
}

/** Marks a serial sold; used when billing a tracked product. */
export async function markSerialSold(
  db: Database, businessId: string, serial: string, saleId: string,
): Promise<void> {
  await db.run(
    "UPDATE serial SET status = 'sold', sale_id = ?, sold_at = ? WHERE business_id = ? AND serial = ? AND status = 'in_stock'",
    [saleId, dt(), businessId, serial],
  );
}

// ------------------------------------------------------- supplier returns

/**
 * Returning goods to a supplier. The stock physically leaves the shop, so the
 * movement must be recorded as well as the paperwork — otherwise the shelf and
 * the system disagree within a week.
 *
 * The return also reduces what is owed to that supplier, because you are not
 * going to pay for goods you sent back.
 */
export async function createPurchaseReturn(
  db: Database,
  input: {
    businessId: string;
    supplierId?: string | null;
    purchaseId?: string | null;
    reason?: string | null;
    items: { productId: string; name: string; qtyMilli: number; unitCostMinor: number }[];
  },
): Promise<{ id: string; number: string; totalMinor: number }> {
  if (input.items.length === 0) throw new Error('A return needs at least one item');
  const ts = dt();
  const totalMinor = input.items.reduce(
    (s, i) => s + Math.round((i.unitCostMinor * i.qtyMilli) / 1000), 0,
  );

  return db.transaction(async (tx) => {
    const id = uuid();
    const number = `PR-${ts.slice(0, 10).replace(/-/g, '')}-${Math.floor(Math.random() * 900 + 100)}`;
    await tx.run(
      `INSERT INTO purchase_return (id, business_id, purchase_id, supplier_id, number, total_minor, reason, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      [id, input.businessId, input.purchaseId ?? null, input.supplierId ?? null, number, totalMinor,
        input.reason ?? null, ts],
    );

    for (const item of input.items) {
      if (item.qtyMilli <= 0) continue;
      await adjustStock(tx, {
        businessId: input.businessId,
        productId: item.productId,
        deltaMilli: -Math.abs(item.qtyMilli),
        reason: 'return',
        refType: 'purchase_return',
        refId: id,
        note: `Returned: ${item.name}`,
        at: ts,
      });
    }

    if (input.supplierId && totalMinor > 0) {
      await tx.run(
        'UPDATE supplier SET balance_minor = balance_minor - ?, updated_at = ? WHERE id = ?',
        [totalMinor, ts, input.supplierId],
      );
    }

    return { id, number, totalMinor };
  });
}
