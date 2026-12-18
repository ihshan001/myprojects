import { adjustStock, type Store, type Variant } from './domain.ts';
import { buildVariantNames } from './variantBuilder.ts';

export type MatrixCell = { row: string; column: string; variant: Variant };
export type StockMatrix = { rowName: string; columnName: string; rows: string[]; columns: string[]; cells: MatrixCell[]; outside: number };
const key = (s: string) => s.trim().toLocaleLowerCase();
/** Matrix only represents existing variants with exact two-axis metadata, not guesses from display names. */
export function stockMatrix(store: Store, productId: string): StockMatrix {
  const product = store.products.find(p => p.id === productId);
  if (!product?.variants || product.variantAxes?.length !== 2) throw new Error('Save exactly two variation types to use the stock matrix.');
  buildVariantNames(product.variantAxes);
  const [rowAxis, columnAxis] = product.variantAxes;
  const rows = rowAxis.values.map(v => v.trim()), columns = columnAxis.values.map(v => v.trim());
  const cells: MatrixCell[] = []; const used = new Set<string>();
  for (const variant of product.variants) {
    if (!variant.options || variant.options.length !== 2) continue;
    const a = variant.options.find(o => key(o.name) === key(rowAxis.name));
    const b = variant.options.find(o => key(o.name) === key(columnAxis.name));
    if (!a || !b) continue;
    const row = rows.find(v => key(v) === key(a.value)), column = columns.find(v => key(v) === key(b.value));
    if (!row || !column) continue;
    const cell = JSON.stringify([key(row), key(column)]);
    if (used.has(cell)) throw new Error('Multiple variations claim the same matrix cell. Fix their type/value pairs first.');
    used.add(cell); cells.push({ row, column, variant });
  }
  return { rowName: rowAxis.name, columnName: columnAxis.name, rows, columns, cells, outside: product.variants.length - cells.length };
}
export type MatrixCount = { variantId: string; expected: number; counted: number };
/** Whole-matrix change is returned as one snapshot; no partial updates on errors. */
export function applyStockMatrix(store: Store, productId: string, changes: MatrixCount[], reason: string): Store {
  const matrix = stockMatrix(store, productId); const memo = reason.trim();
  if (!memo || memo.length > 100 || /[\u0000-\u001f\u007f]/.test(memo)) throw new Error('Enter a reason of up to 100 characters.');
  if (changes.length !== matrix.cells.length || new Set(changes.map(c => c.variantId)).size !== changes.length) throw new Error('Matrix cells changed. Reload and review them.');
  const byId = new Map(matrix.cells.map(c => [c.variant.id, c.variant]));
  for (const c of changes) {
    const variant = byId.get(c.variantId);
    if (!variant || c.expected !== variant.stock) throw new Error('Matrix stock changed. Reload and review before saving.');
    if (!Number.isSafeInteger(c.counted) || c.counted < 0) throw new Error('Enter non-negative whole numbers for every existing variation.');
  }
  if (!changes.some(c => c.counted !== c.expected)) throw new Error('No stock changes to record.');
  let next = store;
  for (const c of changes) if (c.counted !== c.expected) next = adjustStock(next, productId, c.variantId, c.counted - c.expected, `Matrix stock: ${memo}`);
  return next;
}
