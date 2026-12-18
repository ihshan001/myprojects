import { validCategories } from './categories.ts';
import { validManualSale, validProductDescription } from './domain.ts';
import { validBusinessDetails, validBusinessPreferences } from './workspaceSettings.ts';
import type { Store } from './domain';
import { validPrinterSettings } from './printerSettings.ts';
import { validFavourites } from './quickSale.ts';
import { validStockCounts } from './stockCounts.ts';
import { validCreditData } from './credit.ts';
import { validSupplierData } from './suppliers.ts';
import { validCashLinks, validCashSessions } from './cashRegister.ts';
import { EXPENSE_LIMIT, validExpense } from './expenses.ts';
import { returnedQuantities } from './returns.ts';

export const LEGACY_KEY = 'universal-pos:demo:v1';
export const DATABASE_NAME = 'universal-pos-demo';
const TABLE = 'workspace';
const RECORD_KEY = 'demo';
const RECOVERY_KEY = 'recovery';
type Recovery = { replacementRevision: number; store: Store };
function validRecovery(value: unknown): value is Recovery { return object(value) && Number.isSafeInteger(value.replacementRevision) && (value.replacementRevision as number) > 0 && validStore(value.store); }
export type DemoRecord = { revision: number; store: Store };
export class DemoConflictError extends Error {
  constructor() { super('This demo was changed in another tab. Reload to see the latest data before trying again.'); this.name = 'DemoConflictError'; }
}
// Guard the structure used by the UI before migrating or opening a snapshot. A
// malformed record must never be treated as an empty demo or overwrite legacy data.
function object(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value); }
function stringFields(item: Record<string, unknown>, fields: string[]) { return fields.every(field => typeof item[field] === 'string'); }
function validStore(value: unknown): value is Store {
  if (!object(value) || !Array.isArray(value.products) || !Array.isArray(value.sales) || !Array.isArray(value.movements) || !stringFields(value, ['shopName', 'businessType'])) return false;
  const productOk = value.products.every(p => object(p) && (p.description === undefined || validProductDescription(p.description)) && stringFields(p, ['id', 'name', 'category', 'color', 'icon']) && (p.lowStockThreshold === undefined || Number.isSafeInteger(p.lowStockThreshold) && (p.lowStockThreshold as number) >= 0 && (p.lowStockThreshold as number) <= 1000000) && ['price', 'cost', 'stock'].every(k => typeof p[k] === 'number') && (p.variants === undefined || Array.isArray(p.variants) && p.variants.every(v => object(v) && (v.active === undefined || typeof v.active === 'boolean') && stringFields(v, ['id', 'name', 'sku', 'barcode']) && typeof v.price === 'number' && typeof v.stock === 'number')));
  const saleOk = value.sales.every(s => object(s) && stringFields(s, ['id', 'createdAt', 'payment']) && typeof s.total === 'number' && Array.isArray(s.items) && s.items.every(item => object(item) && stringFields(item, ['productId', 'name']) && ['price', 'cost', 'quantity'].every(k => typeof item[k] === 'number')));
  const movementOk = value.movements.every(m => object(m) && stringFields(m, ['id', 'productId', 'createdAt', 'reason']) && typeof m.quantity === 'number');
  const customersOk = value.customers === undefined || Array.isArray(value.customers) && value.customers.every(c => object(c) && stringFields(c, ['id', 'name', 'phone', 'address', 'note', 'createdAt', 'updatedAt']) && typeof c.archived === 'boolean');
  const heldOk = value.heldSales === undefined || Array.isArray(value.heldSales) && value.heldSales.every(h => object(h) && stringFields(h, ['id', 'label', 'createdAt', 'updatedAt']) && Array.isArray(h.items) && h.items.every(item => object(item) && typeof item.productId === 'string' && typeof item.quantity === 'number'));
  const refundsOk = value.refunds === undefined || Array.isArray(value.refunds) && value.refunds.every(r => object(r) && stringFields(r, ['id', 'saleId', 'createdAt', 'note']) && typeof r.amount === 'number' && (r.items === undefined || Array.isArray(r.items) && r.items.every(item => object(item) && typeof item.saleItemIndex === 'number' && typeof item.quantity === 'number' && typeof item.restock === 'boolean')));
  const expensesOk = value.expenses === undefined || Array.isArray(value.expenses) && value.expenses.length <= EXPENSE_LIMIT && value.expenses.every(validExpense) && new Set(value.expenses.map(e => e.id)).size === value.expenses.length;
  const cashSessionsOk = value.cashSessions === undefined || validCashSessions(value.cashSessions);
  if (!cashSessionsOk || !productOk || !saleOk || !movementOk || !customersOk || !heldOk || !refundsOk || !expensesOk) return false;
  // Return screens rely on valid sold quantities, references and cumulative returns.
  // Reject corrupt snapshots without replacing them; this is not full backup validation.
  const store = value as unknown as Store;
  if (store.categories !== undefined && !validCategories(store.categories)) return false;
  if (store.businessDetails !== undefined && !validBusinessDetails(store.businessDetails) || store.businessPreferences !== undefined && !validBusinessPreferences(store.businessPreferences)) return false;
  if (store.printerSettings !== undefined && !validPrinterSettings(store.printerSettings)) return false;
  if (!validFavourites(store) || !validStockCounts(store) || !validSupplierData(store) || !validCreditData(store) || !validCashLinks(store)) return false;
  if (store.sales.some(s => !Number.isSafeInteger(s.total) || s.total < 0 || !validManualSale(s) || (s.kind !== 'manual' && !s.items.length) || s.items.some(item => !Number.isSafeInteger(item.quantity) || item.quantity <= 0))) return false;
  const manualIds = new Set(store.sales.filter(sale => sale.kind === 'manual').map(sale => sale.id));
  if ((store.refunds ?? []).some(refund => manualIds.has(refund.saleId)) || store.movements.some(movement => movement.saleId && manualIds.has(movement.saleId))) return false;
  const salesById = new Map(store.sales.map(sale => [sale.id, sale]));
  if (salesById.size !== store.sales.length) return false;
  const groups = new Map<string, NonNullable<Store['refunds']>>();
  for (const refund of store.refunds ?? []) {
    if (!salesById.has(refund.saleId) || !Number.isSafeInteger(refund.amount) || refund.amount < 0) return false;
    const group = groups.get(refund.saleId) ?? [];
    group.push(refund); groups.set(refund.saleId, group);
  }
  try {
    for (const [saleId, refunds] of groups) {
      const sale = salesById.get(saleId)!;
      returnedQuantities(sale, refunds);
      const total = refunds.reduce((sum, refund) => sum + refund.amount, 0);
      if (!Number.isSafeInteger(total) || total > sale.total) return false;
    }
  } catch { return false; }
  return true;
}
function validRecord(value: unknown): value is DemoRecord {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<DemoRecord>;
  return Number.isSafeInteger(item.revision) && (item.revision ?? 0) > 0 && validStore(item.store);
}
export function createDemoRepository(factory: IDBFactory, legacy: Pick<Storage, 'getItem' | 'removeItem'>, name = DATABASE_NAME) {
  let connection: Promise<IDBDatabase> | undefined;
  function open(): Promise<IDBDatabase> {
    if (!connection) connection = new Promise<IDBDatabase>((resolve, reject) => {
      const req = factory.open(name, 1);
      let blocked = false;
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(TABLE)) req.result.createObjectStore(TABLE); };
      req.onerror = () => reject(req.error ?? new Error('Could not open local demo storage.'));
      req.onblocked = () => { blocked = true; reject(new Error('Local storage is blocked by another open tab. Close it and retry.')); };
      req.onsuccess = () => { const db = req.result; if (blocked) { db.close(); return; } db.onversionchange = () => { db.close(); connection = undefined; }; resolve(db); };
    }).catch(error => { connection = undefined; throw error; });
    return connection!;
  }
  async function read(): Promise<DemoRecord | null> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TABLE, 'readonly');
      const request = tx.objectStore(TABLE).get(RECORD_KEY);
      let record: DemoRecord | null = null;
      request.onsuccess = () => {
        if (request.result !== undefined && !validRecord(request.result)) { tx.abort(); return; }
        record = request.result ?? null;
      };
      tx.oncomplete = () => resolve(record);
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Saved demo data is invalid or could not be read.'));
    });
  }
  async function write(store: Store, expectedRevision: number | null, options: { checkpoint?: boolean } = {}): Promise<DemoRecord> {
    if (!validStore(store)) throw new Error('Invalid demo data; nothing was saved.');
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TABLE, 'readwrite');
      const table = tx.objectStore(TABLE);
      const request = table.get(RECORD_KEY);
      let result: DemoRecord | undefined;
      let conflict = false;
      request.onsuccess = () => {
        const current: unknown = request.result;
        if (current !== undefined && !validRecord(current)) { tx.abort(); return; }
        if ((current?.revision ?? null) !== expectedRevision) { conflict = true; tx.abort(); return; }
        const revision = (current?.revision ?? 0) + 1;
        if (!Number.isSafeInteger(revision)) { tx.abort(); return; }
        result = { revision, store };
        if (options.checkpoint && current) table.put({ replacementRevision: revision, store: current.store } satisfies Recovery, RECOVERY_KEY);
        else table.delete(RECOVERY_KEY);
        table.put(result, RECORD_KEY);
      };
      tx.oncomplete = () => result ? resolve(result) : reject(new Error('No demo data was saved.'));
      tx.onabort = tx.onerror = () => reject(conflict ? new DemoConflictError() : tx.error ?? new Error('Could not save demo data.'));
    });
  }
  // A checkpoint is usable only while the replacement remains the latest write.
  // Both keys live in the same transaction so a failed write cannot orphan one.
  async function hasRecovery(expectedRevision: number | null): Promise<boolean> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TABLE, 'readonly'); const table = tx.objectStore(TABLE);
      const current = table.get(RECORD_KEY); const checkpoint = table.get(RECOVERY_KEY);
      let available = false; let conflict = false;
      checkpoint.onsuccess = () => {
        if (current.result !== undefined && !validRecord(current.result) || checkpoint.result !== undefined && !validRecovery(checkpoint.result)) { tx.abort(); return; }
        if ((current.result?.revision ?? null) !== expectedRevision) { conflict = true; tx.abort(); return; }
        available = !!checkpoint.result && checkpoint.result.replacementRevision === current.result?.revision;
      };
      tx.oncomplete = () => resolve(available);
      tx.onabort = tx.onerror = () => reject(conflict ? new DemoConflictError() : tx.error ?? new Error('Could not read recovery checkpoint.'));
    });
  }
  async function undoRecovery(expectedRevision: number | null): Promise<DemoRecord> {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TABLE, 'readwrite'); const table = tx.objectStore(TABLE);
      const current = table.get(RECORD_KEY); const checkpoint = table.get(RECOVERY_KEY);
      let result: DemoRecord | undefined; let conflict = false;
      checkpoint.onsuccess = () => {
        if (!validRecord(current.result)) { tx.abort(); return; }
        if (current.result.revision !== expectedRevision) { conflict = true; tx.abort(); return; }
        if (!validRecovery(checkpoint.result)) { tx.abort(); return; }
        if (checkpoint.result.replacementRevision !== current.result.revision) { conflict = true; tx.abort(); return; }
        const revision = current.result.revision + 1;
        if (!Number.isSafeInteger(revision)) { tx.abort(); return; }
        result = { revision, store: checkpoint.result.store };
        table.put(result, RECORD_KEY); table.delete(RECOVERY_KEY);
      };
      tx.oncomplete = () => result ? resolve(result) : reject(new Error('No recovery was performed.'));
      tx.onabort = tx.onerror = () => reject(conflict ? new DemoConflictError() : tx.error ?? new Error('Recovery checkpoint is unavailable or invalid.'));
    });
  }
  async function load(): Promise<DemoRecord | null> {
    const existing = await read();
    if (existing) return existing;
    // Fail closed on inaccessible or corrupt old data: never silently replace it.
    const raw = legacy.getItem(LEGACY_KEY);
    if (raw === null) return null;
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { throw new Error('The previous demo data could not be read. It has not been removed.'); }
    if (!validStore(parsed)) throw new Error('The previous demo data is invalid. It has not been removed.');
    let result: DemoRecord;
    try { result = await write(parsed, null); }
    catch (error) {
      // Another tab may have completed migration while this tab was reading.
      if (error instanceof DemoConflictError) return read();
      throw error;
    }
    try { if (legacy.getItem(LEGACY_KEY) === raw) legacy.removeItem(LEGACY_KEY); } catch { /* The committed IndexedDB copy remains authoritative. */ }
    return result;
  }
  return { load, write, hasRecovery, undoRecovery };
}
