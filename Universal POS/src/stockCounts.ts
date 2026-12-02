import { adjustStock, id, resolveLine, type Store } from './domain.ts';

export type StockCountLine = { productId: string; variantId?: string; name: string; expected: number; counted: number; movementId?: string };
export type StockCount = { id: string; createdAt: string; reason: string; items: StockCountLine[] };
export type CountInput = { productId: string; variantId?: string; expected: number; counted: number };
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && v === v.trim() && !/[\u0000-\u001f\u007f]/.test(v);
const timestamp = (v: unknown) => typeof v === 'string' && v.length <= 80 && Number.isFinite(Date.parse(v));
const stock = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const keys = (obj: object, allowed: string[]) => Object.keys(obj).every(k => allowed.includes(k));
const lineKey = (p: string, v?: string) => JSON.stringify([p, v ?? null]);

/** Check immutable counts against their adjustment movements, while tolerating old stores without counts. */
export function validStockCounts(store: Store): boolean {
  const counts = store.stockCounts ?? [];
  if (!Array.isArray(counts) || counts.length > 1000) return false;
  const products = new Map(store.products.map(p => [p.id, p]));
  const movements = new Map(store.movements.map(m => [m.id, m]));
  if (movements.size !== store.movements.length) return false;
  const countIds = new Set<string>(); const movementIds = new Set<string>();
  for (const count of counts) {
    if (!count || typeof count !== 'object' || Array.isArray(count) || !keys(count, ['id', 'createdAt', 'reason', 'items']) || !text(count.id, 120) || countIds.has(count.id) || !timestamp(count.createdAt) || !text(count.reason, 100) || !Array.isArray(count.items) || !count.items.length || count.items.length > 100) return false;
    countIds.add(count.id); const lines = new Set<string>();
    for (const line of count.items) {
      if (!line || typeof line !== 'object' || Array.isArray(line) || !keys(line, ['productId', 'variantId', 'name', 'expected', 'counted', 'movementId']) || !text(line.productId, 120) || line.variantId !== undefined && !text(line.variantId, 120) || !(typeof line.name === 'string' && line.name.length > 0 && line.name.length <= 2003) || !stock(line.expected) || !stock(line.counted)) return false;
      const p = products.get(line.productId);
      if (!p || (p.variants === undefined ? line.variantId !== undefined : !line.variantId || !p.variants.some(v => v.id === line.variantId))) return false;
      const key = lineKey(line.productId, line.variantId); if (lines.has(key)) return false; lines.add(key);
      const difference = line.counted - line.expected;
      if (!Number.isSafeInteger(difference)) return false;
      if (!difference) { if (line.movementId !== undefined) return false; continue; }
      if (!text(line.movementId, 120) || movementIds.has(line.movementId)) return false;
      movementIds.add(line.movementId); const m = movements.get(line.movementId);
      if (!m || m.reason !== 'stock_count' || m.stockCountId !== count.id || m.productId !== line.productId || m.variantId !== line.variantId || m.quantity !== difference || m.createdAt !== count.createdAt || m.note !== `Stock count: ${count.reason}` || m.saleId !== undefined || m.refundId !== undefined || m.purchaseId !== undefined) return false;
    }
  }
  return !store.movements.some(m => (m.reason === 'stock_count' || m.stockCountId !== undefined) && (m.reason !== 'stock_count' || !m.stockCountId || !countIds.has(m.stockCountId) || !movementIds.has(m.id)));
}

/** Reconciles selected whole-unit counts in one saved snapshot; zero-difference counts are retained. */
export function recordStockCount(store: Store, inputs: CountInput[], reason: string, now = new Date()): Store {
  if (!validStockCounts(store)) throw new Error('Invalid stock-count data.');
  const memo = reason.trim(); const counts = store.stockCounts ?? [];
  if (counts.length >= 1000 || !Array.isArray(inputs) || !inputs.length || inputs.length > 100 || !text(memo, 100)) throw new Error('Choose 1 to 100 items and enter a count reason.');
  const seen = new Set<string>();
  for (const input of inputs) {
    const key = lineKey(input.productId, input.variantId);
    if (seen.has(key) || !stock(input.expected) || !stock(input.counted)) throw new Error('Use distinct items and non-negative whole-number counts.');
    seen.add(key);
    if (resolveLine(store, input).stock !== input.expected) throw new Error('Stock changed since the item was added. Start the count again.');
  }
  const countId = id(); const createdAt = now.toISOString(); let next = store; const items: StockCountLine[] = [];
  for (const input of inputs) {
    const selected = resolveLine(next, input); const difference = input.counted - input.expected;
    if (!Number.isSafeInteger(difference)) throw new Error('Count difference is too large.');
    let movementId: string | undefined;
    if (difference) {
      next = adjustStock(next, input.productId, input.variantId, difference, `Stock count: ${memo}`);
      const movement = next.movements[next.movements.length - 1]; movementId = movement.id;
      next = { ...next, movements: [...next.movements.slice(0, -1), { ...movement, reason: 'stock_count', stockCountId: countId, createdAt }] };
    }
    items.push({ productId: input.productId, ...(input.variantId ? { variantId: input.variantId } : {}), name: selected.name, expected: input.expected, counted: input.counted, ...(movementId ? { movementId } : {}) });
  }
  return { ...next, stockCounts: [{ id: countId, createdAt, reason: memo, items }, ...counts] };
}
