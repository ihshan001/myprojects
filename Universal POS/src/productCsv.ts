import Papa from 'papaparse';
import { addProduct, addVariant, normalizeAttributes, parseMoneyInput, type ProductAttribute, type Store } from './domain.ts';

export const MAX_PRODUCT_CSV_BYTES = 2 * 1024 * 1024;
const headers = ['product_key', 'type', 'product_name', 'category', 'default_price_lkr', 'cost_lkr', 'variation_name', 'variation_price_lkr', 'stock', 'sku', 'barcode', 'details_json', 'status', 'variation_options_json', 'variation_status'] as const;
const legacyHeaders = headers.slice(0, 12);
const previousHeaders = headers.slice(0, 14);
type Row = Record<typeof headers[number], string>;
type ImportedVariant = { active?: boolean; options?: ProductAttribute[]; name: string; price: number; stock: number; sku: string; barcode: string };
type ImportedProduct = { active?: boolean; sku?: string; barcode?: string; name: string; category: string; price: number; cost: number; stock: number; attributes: ProductAttribute[]; variants?: ImportedVariant[] };
export type ProductImport = { products: ImportedProduct[]; rowCount: number };
const money = (amount: number) => `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, '0')}`;
// CSV fields opened by spreadsheet software must never become executable formulas.
const unsafe = (value: string) => /^[\s\u0000-\u001f]*[=+@\-]/u.test(value) || /^[\t\r]/.test(value);
function checkText(value: string, max: number, label: string, required = false) {
  const trimmed = value.trim();
  if ((required && !trimmed) || value.length > max || unsafe(value)) throw new Error(`${label} is missing, too long, or starts with a spreadsheet formula character.`);
  return trimmed;
}
function price(value: string, zero: boolean, row: number) {
  const parsed = parseMoneyInput(value.trim());
  if (!Number.isSafeInteger(parsed) || parsed < (zero ? 0 : 1)) throw new Error(`Row ${row}: enter a valid ${zero ? 'non-negative' : 'positive'} price with at most two decimal places.`);
  return parsed;
}
function count(value: string, row: number) {
  if (!/^\d+$/.test(value.trim())) throw new Error(`Row ${row}: stock must be a non-negative whole number.`);
  const result = Number(value.trim());
  if (!Number.isSafeInteger(result)) throw new Error(`Row ${row}: stock is too large.`);
  return result;
}
function details(value: string, row: number): ProductAttribute[] {
  if (!value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.length > 20 || !parsed.every(item => item && typeof item === 'object' && !Array.isArray(item) && Object.keys(item).sort().join(',') === 'name,value' && typeof item.name === 'string' && typeof item.value === 'string')) throw new Error();
    const normalized = normalizeAttributes(parsed);
    if (normalized.length !== parsed.length) throw new Error();
    return normalized;
  } catch { throw new Error(`Row ${row}: details_json must be an array of valid name/value objects.`); }
}
export function parseProductCsv(csv: string): ProductImport {
  if (new TextEncoder().encode(csv).length > MAX_PRODUCT_CSV_BYTES) throw new Error('Product file is too large (2 MB maximum).');
  const parsed = Papa.parse<string[]>(csv.replace(/^\uFEFF/, ''), { skipEmptyLines: 'greedy' });
  if (parsed.errors.length) throw new Error('Could not read the CSV. Check quotes and separators.');
  const [head, ...rows] = parsed.data;
  const legacy = !!head && head.length === legacyHeaders.length && legacyHeaders.every((h, i) => head[i] === h);
  const previous = !!head && head.length === previousHeaders.length && previousHeaders.every((h, i) => head[i] === h);
  if (!legacy && !previous && (!head || head.length !== headers.length || !headers.every((h, i) => head[i] === h))) throw new Error('CSV columns do not match the Universal POS product template.');
  if (!rows.length || rows.length > 5000) throw new Error('The file must contain between 1 and 5,000 product rows.');
  const groups = new Map<string, ImportedProduct>();
  const names = new Set<string>();
  const emptyKeys = new Set<string>();
  const barcodeSet = new Set<string>();
  for (const [index, cells] of rows.entries()) {
    const line = index + 2;
    if (cells.length !== (legacy ? legacyHeaders.length : previous ? previousHeaders.length : headers.length)) throw new Error(`Row ${line}: incorrect number of columns.`);
    const row = Object.fromEntries(headers.map((key, i) => [key, cells[i] ?? ''])) as Row;
    const key = checkText(row.product_key, 120, `Row ${line}: product_key`, true);
    if (!['simple', 'variant'].includes(row.type)) throw new Error(`Row ${line}: type must be simple or variant.`);
    const name = checkText(row.product_name, 100, `Row ${line}: product name`, true);
    const category = checkText(row.category, 50, `Row ${line}: category`) || 'General';
    const basePrice = price(row.default_price_lkr, false, line);
    const cost = price(row.cost_lkr, true, line);
    const attrs = details(row.details_json, line);
    const stock = count(row.stock, line);
    if (row.status && !['active', 'inactive'].includes(row.status)) throw new Error(`Row ${line}: status must be active or inactive.`);
    const active = row.status !== 'inactive';
    if (row.variation_status && !['active', 'inactive'].includes(row.variation_status)) throw new Error(`Row ${line}: variation_status must be active or inactive.`);
    let product = groups.get(key);
    if (!product) {
      const nameKey = name.toLocaleLowerCase();
      if (names.has(nameKey)) throw new Error(`Row ${line}: product names must be unique in the file.`);
      names.add(nameKey);
      product = { name, category, price: basePrice, cost, stock: 0, attributes: attrs, ...(active ? {} : { active: false }), ...(row.type === 'variant' ? { variants: [] } : {}) };
      groups.set(key, product);
      if (groups.size > 1000) throw new Error('A product file can contain at most 1,000 products.');
    } else if (emptyKeys.has(key) || !product.variants || row.type !== 'variant' || product.name !== name || product.category !== category || product.price !== basePrice || product.cost !== cost || (product.active !== false) !== active || JSON.stringify(product.attributes) !== JSON.stringify(attrs)) {
      throw new Error(`Row ${line}: rows sharing a product_key must describe the same variant product.`);
    }
    if (product.variants) {
      const variationName = checkText(row.variation_name, 100, `Row ${line}: variation name`);
      if (!variationName) {
        if (product.variants.length || stock !== 0 || row.variation_price_lkr || row.sku || row.barcode || (row.variation_options_json.trim() && row.variation_options_json.trim() !== '[]') || row.variation_status) throw new Error(`Row ${line}: an empty variation product must have zero stock and no variation fields.`);
        // Mark an empty product so it cannot be mixed with subsequent rows.
        groups.delete(key); groups.set(key, { ...product, variants: [], stock: 0 });
        emptyKeys.add(key);
      } else {
        if (emptyKeys.has(key)) throw new Error(`Row ${line}: empty and named variations cannot share a product_key.`);
        if (product.variants.some(v => v.name.toLocaleLowerCase() === variationName.toLocaleLowerCase())) throw new Error(`Row ${line}: duplicate variation name.`);
        const options = details(row.variation_options_json, line);
        if (options.length > 3) throw new Error(`Row ${line}: variation options have at most 3 types.`);
        const variant = { ...(row.variation_status === 'inactive' ? { active: false } : {}), ...(options.length ? { options } : {}), name: variationName, price: price(row.variation_price_lkr, false, line), stock, sku: checkText(row.sku, 50, `Row ${line}: SKU`), barcode: checkText(row.barcode, 80, `Row ${line}: barcode`) };
        if (variant.barcode && barcodeSet.has(variant.barcode)) throw new Error(`Row ${line}: duplicate barcode in file.`);
        if (variant.barcode) barcodeSet.add(variant.barcode);
        product.variants.push(variant); product.stock += stock;
        if (!Number.isSafeInteger(product.stock)) throw new Error(`Row ${line}: total stock is too large.`);
      }
    } else {
      if (row.variation_name || row.variation_price_lkr || row.variation_status || (row.variation_options_json.trim() && row.variation_options_json.trim() !== '[]')) throw new Error(`Row ${line}: simple products cannot have variation fields.`);
      const sku = checkText(row.sku, 50, `Row ${line}: SKU`);
      const barcode = checkText(row.barcode, 80, `Row ${line}: barcode`);
      if (barcode && barcodeSet.has(barcode)) throw new Error(`Row ${line}: duplicate barcode in file.`);
      if (barcode) barcodeSet.add(barcode);
      if (sku || barcode) { product.sku = sku; product.barcode = barcode; }
      product.stock = stock;
    }
  }
  return { products: [...groups.values()], rowCount: rows.length };
}

export function appendImportedProducts(store: Store, imported: ProductImport): Store {
  const names = new Set(store.products.map(p => p.name.trim().toLocaleLowerCase()));
  for (const product of imported.products) {
    if (names.has(product.name.toLocaleLowerCase())) throw new Error(`A product named “${product.name}” already exists. Rename it or remove it from the file; no products were imported.`);
    names.add(product.name.toLocaleLowerCase());
  }
  let next = store;
  for (const product of imported.products) {
    next = addProduct(next, { name: product.name, category: product.category, price: product.price, cost: product.cost, stock: product.variants ? 0 : product.stock, ...(product.active === false ? { active: false } : {}), ...(product.variants ? {} : { ...(product.sku || product.barcode ? { sku: product.sku, barcode: product.barcode } : {}) }), attributes: product.attributes, color: 'peach', icon: 'package', ...(product.variants ? { variants: [] } : {}) });
    const productId = next.products[0].id;
    for (const variant of product.variants ?? []) next = addVariant(next, productId, variant);
  }
  return next;
}

export function exportProductCsv(store: Store): string {
  if (!store.products.length) throw new Error('There are no products to export yet.');
  const rows: Row[] = [];
  for (const [index, product] of store.products.entries()) {
    const common = { product_key: `product-${index + 1}`, type: product.variants === undefined ? 'simple' : 'variant', product_name: product.name, category: product.category, default_price_lkr: money(product.price), cost_lkr: money(product.cost), details_json: JSON.stringify(product.attributes ?? []), status: product.active === false ? 'inactive' : 'active' };
    const variants = product.variants;
    if (variants?.length) {
      for (const variant of variants) rows.push({ ...common, variation_name: variant.name, variation_price_lkr: money(variant.price), stock: String(variant.stock), sku: variant.sku, barcode: variant.barcode, variation_options_json: JSON.stringify(variant.options ?? []), variation_status: variant.active === false ? 'inactive' : 'active' });
    } else rows.push({ ...common, variation_name: '', variation_price_lkr: '', stock: String(variants ? 0 : product.stock), sku: variants ? '' : (product.sku ?? ''), barcode: variants ? '' : (product.barcode ?? ''), variation_options_json: '[]', variation_status: '' });
  }
  const csv = Papa.unparse({ fields: [...headers], data: rows.map(row => headers.map(h => row[h])) }, { newline: '\r\n' });
  // Validate exported text too, so opening it in spreadsheet software cannot execute a formula.
  parseProductCsv(csv);
  return '\uFEFF' + csv;
}
