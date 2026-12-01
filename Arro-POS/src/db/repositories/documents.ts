/**
 * repositories/documents.ts — estimates, challans and invoices.
 *
 * All three share one table because they are the same shape at different
 * stages: a quote that becomes a delivery note that becomes a tax invoice.
 * `convertDocument` turns any of them into a real sale, which is the only way
 * a document affects stock or the customer's balance.
 */
import type { Database } from '../index';
import type {
  BusinessDocument, DocumentItem, DocumentKind, DocumentStatus, RecurringFrequency,
  RecurringInvoice, Unit,
} from '../../core/types';
import { nowIso, uuid } from '../../lib/format';

const dt = () => nowIso();

const PREFIX: Record<DocumentKind, string> = { estimate: 'EST', challan: 'CHL', invoice: 'INV' };

interface DocRow {
  id: string; business_id: string; kind: string; number: string; customer_id: string | null;
  customer_name: string | null; status: string; sale_id: string | null; subtotal_minor: number;
  total_minor: number; valid_until: string | null; due_at: string | null; note: string | null;
  converted_at: string | null; created_at: string;
}
const toDoc = (r: DocRow): BusinessDocument => ({
  id: r.id, businessId: r.business_id, kind: r.kind as DocumentKind, number: r.number,
  customerId: r.customer_id, customerName: r.customer_name, status: r.status as DocumentStatus,
  saleId: r.sale_id, subtotalMinor: Number(r.subtotal_minor), totalMinor: Number(r.total_minor),
  validUntil: r.valid_until, dueAt: r.due_at, note: r.note, convertedAt: r.converted_at,
  createdAt: r.created_at,
});

export async function listDocuments(
  db: Database,
  businessId: string,
  kind: DocumentKind,
  status?: DocumentStatus,
): Promise<BusinessDocument[]> {
  const where = ['business_id = ?', 'kind = ?', 'deleted_at IS NULL'];
  const params: (string | number)[] = [businessId, kind];
  if (status) { where.push('status = ?'); params.push(status); }
  const rows = await db.all<DocRow>(
    `SELECT * FROM document WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 500`, params,
  );
  return rows.map(toDoc);
}

export async function getDocument(db: Database, id: string): Promise<BusinessDocument | null> {
  const row = await db.get<DocRow>('SELECT * FROM document WHERE id = ?', id);
  return row ? toDoc(row) : null;
}

export async function getDocumentItems(db: Database, documentId: string): Promise<DocumentItem[]> {
  const rows = await db.all<{
    id: string; document_id: string; product_id: string | null; name: string; unit: string;
    qty_milli: number; unit_price_minor: number; discount_minor: number; line_total_minor: number;
    sort_order: number;
  }>('SELECT * FROM document_item WHERE document_id = ? ORDER BY sort_order', documentId);
  return rows.map((r) => ({
    id: r.id, documentId: r.document_id, productId: r.product_id, name: r.name,
    unit: r.unit as Unit, qtyMilli: Number(r.qty_milli), unitPriceMinor: Number(r.unit_price_minor),
    discountMinor: Number(r.discount_minor), lineTotalMinor: Number(r.line_total_minor),
    sortOrder: Number(r.sort_order),
  }));
}

export interface DocumentDraft {
  businessId: string;
  kind: DocumentKind;
  customerId?: string | null;
  customerName?: string | null;
  validUntil?: string | null;
  dueAt?: string | null;
  note?: string | null;
  items: { productId?: string | null; name: string; unit?: Unit; qtyMilli: number; unitPriceMinor: number }[];
}

export async function createDocument(db: Database, input: DocumentDraft): Promise<BusinessDocument> {
  const ts = dt();
  return db.transaction(async (tx) => {
    const id = uuid();
    // Number from a counter that only ever moves forward, never from COUNT(*).
    // Counting gave INV-0003 again after INV-0002 was deleted, so two documents
    // in the same year could share a number - exact
    const prefix = await tx.get<{ bill_prefix: string | null }>(
      'SELECT bill_prefix FROM business WHERE id = ?', input.businessId,
    );
    const customPrefix = (prefix?.bill_prefix ?? '').trim();
    // Only the invoice series honours the shop's own prefix; estimates and
    // challans keep their fixed letters so the three never collide.
    const letters = input.kind === 'invoice' && customPrefix ? customPrefix : PREFIX[input.kind];
    const used = await tx.get<{ n: number | null }>(
      'SELECT MAX(CAST(SUBSTR(number, LENGTH(?) + 2) AS INTEGER)) AS n FROM document WHERE business_id = ? AND kind = ? AND number LIKE ?',
      [letters, input.businessId, input.kind, `${letters}-%`],
    );
    const number = `${letters}-${String((used?.n ?? 0) + 1).padStart(4, '0')}`;
    const subtotal = input.items.reduce(
      (s, i) => s + Math.round((i.unitPriceMinor * i.qtyMilli) / 1000), 0,
    );
    await tx.run(
      `INSERT INTO document (id, business_id, kind, number, customer_id, customer_name, status,
        subtotal_minor, total_minor, valid_until, due_at, note, created_at, updated_at)
       VALUES (?,?,?,?,?,?,'draft',?,?,?,?,?,?,?)`,
      [id, input.businessId, input.kind, number, input.customerId ?? null, input.customerName ?? null,
        subtotal, subtotal, input.validUntil ?? null, input.dueAt ?? null, input.note ?? null, ts, ts],
    );
    for (let i = 0; i < input.items.length; i += 1) {
      const it = input.items[i];
      const lineTotal = Math.round((it.unitPriceMinor * it.qtyMilli) / 1000);
      await tx.run(
        `INSERT INTO document_item (id, document_id, product_id, name, unit, qty_milli,
          unit_price_minor, discount_minor, line_total_minor, sort_order)
         VALUES (?,?,?,?,?,?,?,0,?,?)`,
        [uuid(), id, it.productId ?? null, it.name, it.unit ?? 'pcs', it.qtyMilli,
          it.unitPriceMinor, lineTotal, i],
      );
    }
    return (await getDocument(tx, id))!;
  });
}

export async function setDocumentStatus(
  db: Database, id: string, status: DocumentStatus,
): Promise<void> {
  await db.run('UPDATE document SET status = ?, updated_at = ? WHERE id = ?', [status, dt(), id]);
}

/**
 * Turn a document into a sale.
 *
 * The sale itself is created by the caller (it needs the cart/payment rules),
 * so this only records the link and closes the document out. Kept separate so
 * the conversion is testable without a payment method.
 */
export async function markDocumentConverted(
  db: Database, id: string, saleId: string,
): Promise<void> {
  await db.run(
    "UPDATE document SET status = 'converted', sale_id = ?, converted_at = ?, updated_at = ? WHERE id = ?",
    [saleId, dt(), dt(), id],
  );
}

export async function deleteDocument(db: Database, id: string): Promise<void> {
  await db.run('UPDATE document SET deleted_at = ?, updated_at = ? WHERE id = ?', [dt(), dt(), id]);
}

/** Counts per kind, for the documents hub. */
export async function documentCounts(
  db: Database, businessId: string,
): Promise<Record<DocumentKind, number>> {
  const rows = await db.all<{ kind: string; n: number }>(
    `SELECT kind, COUNT(*) AS n FROM document
     WHERE business_id = ? AND deleted_at IS NULL AND status != 'converted' GROUP BY kind`,
    businessId,
  );
  const out: Record<DocumentKind, number> = { estimate: 0, challan: 0, invoice: 0 };
  for (const r of rows) {
    if (r.kind in out) out[r.kind as DocumentKind] = Number(r.n);
  }
  return out;
}

// ------------------------------------------------------------ recurring bills

interface RecurringRow {
  id: string; business_id: string; customer_id: string | null; customer_name: string | null;
  frequency: string; next_run_at: string | null; last_run_at: string | null; active: number;
  payload: string; total_minor: number; runs: number; created_at: string;
}
const toRecurring = (r: RecurringRow): RecurringInvoice => ({
  id: r.id, businessId: r.business_id, customerId: r.customer_id, customerName: r.customer_name,
  frequency: r.frequency as RecurringFrequency, nextRunAt: r.next_run_at, lastRunAt: r.last_run_at,
  active: Number(r.active) === 1, payload: r.payload, totalMinor: Number(r.total_minor),
  runs: Number(r.runs), createdAt: r.created_at,
});

export async function listRecurring(db: Database, businessId: string): Promise<RecurringInvoice[]> {
  const rows = await db.all<RecurringRow>(
    'SELECT * FROM recurring_invoice WHERE business_id = ? ORDER BY created_at DESC', businessId,
  );
  return rows.map(toRecurring);
}

/** Advance a date by one period, in local calendar terms. */
export function addPeriod(fromIso: string, frequency: RecurringFrequency): string {
  const d = new Date(fromIso);
  const add = { daily: 1, weekly: 7, monthly: 1, quarterly: 3, yearly: 12 }[frequency];
  if (frequency === 'daily' || frequency === 'weekly') d.setDate(d.getDate() + add);
  else d.setMonth(d.getMonth() + add);
  return d.toISOString();
}

export async function saveRecurring(
  db: Database,
  input: Partial<RecurringInvoice> & { businessId: string; payload: string },
): Promise<RecurringInvoice> {
  const ts = dt();
  if (input.id) {
    await db.run(
      `UPDATE recurring_invoice SET customer_id=?, customer_name=?, frequency=?, next_run_at=?,
        active=?, payload=?, total_minor=?, updated_at=? WHERE id=?`,
      [input.customerId ?? null, input.customerName ?? null, input.frequency ?? 'monthly',
        input.nextRunAt ?? ts, input.active === false ? 0 : 1, input.payload,
        input.totalMinor ?? 0, ts, input.id],
    );
    const row = await db.get<RecurringRow>('SELECT * FROM recurring_invoice WHERE id = ?', input.id);
    return toRecurring(row!);
  }
  const id = uuid();
  await db.run(
    `INSERT INTO recurring_invoice (id, business_id, customer_id, customer_name, frequency,
      next_run_at, active, payload, total_minor, runs, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,0,?,?)`,
    [id, input.businessId, input.customerId ?? null, input.customerName ?? null,
      input.frequency ?? 'monthly', input.nextRunAt ?? ts, 1, input.payload, input.totalMinor ?? 0, ts, ts],
  );
  const row = await db.get<RecurringRow>('SELECT * FROM recurring_invoice WHERE id = ?', id);
  return toRecurring(row!);
}

/** Records that a recurring bill ran and schedules the next one. */
export async function markRecurringRun(db: Database, id: string): Promise<void> {
  const row = await db.get<RecurringRow>('SELECT * FROM recurring_invoice WHERE id = ?', id);
  if (!row) return;
  const ts = dt();
  const next = addPeriod(row.next_run_at ?? ts, row.frequency as RecurringFrequency);
  await db.run(
    'UPDATE recurring_invoice SET last_run_at = ?, next_run_at = ?, runs = runs + 1, updated_at = ? WHERE id = ?',
    [ts, next, ts, id],
  );
}

export async function deleteRecurring(db: Database, id: string): Promise<void> {
  await db.run('DELETE FROM recurring_invoice WHERE id = ?', id);
}
