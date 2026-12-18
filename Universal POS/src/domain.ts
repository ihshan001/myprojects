import type { Category } from './categories.ts';
import { PAYMENT_METHODS, type BusinessDetails, type BusinessPreferences } from './workspaceSettings.ts';
import type { PrinterSettings } from './printerSettings.ts';
import type { StockCount } from './stockCounts.ts';
import { creditBalance, type CreditPayment } from './credit.ts';
import { validExpenseDate } from './expenses.ts';
import type { Supplier, Purchase } from './suppliers.ts';
import { linkCashRefund, linkCashSale, type CashSession } from './cashRegister.ts';
import type { Expense } from './expenses.ts';
import type { Customer } from './customers.ts';
import { quoteReturn } from './returns.ts';
export type Variant = { active?: boolean; options?: ProductAttribute[]; id: string; name: string; price: number; stock: number; sku: string; barcode: string };
export type ProductAttribute = { name: string; value: string };
export type VariantAxis = { name: string; values: string[] };
export type Product = { description?: string; lowStockThreshold?: number; variantAxes?: VariantAxis[]; active?: boolean; image?: string; sku?: string; barcode?: string; attributes?: ProductAttribute[]; id: string; name: string; category: string; price: number; cost: number; stock: number; color: string; icon: string; variants?: Variant[] };
export type CartLine = { productId: string; variantId?: string; quantity: number; discountPerItem?: number };
export type HeldSale = { id: string; label: string; createdAt: string; updatedAt: string; items: Omit<CartLine, 'discountPerItem'>[] };
export type PaymentMethod = 'Cash' | 'Card' | 'Bank transfer' | 'QR payment' | 'Other';
export type Payment = { method: PaymentMethod; amount: number; tendered?: number };
export type Tender = { method: PaymentMethod; amount: number };
export type Sale = { kind?: 'manual'; manualAmount?: number; manualDescription?: string; creditDueDate?: string; customerId?: string; customerName?: string; id: string; createdAt: string; total: number; payment: PaymentMethod | 'Split' | 'No payment'; payments?: Payment[]; taxRateBps?: number; tax?: number; subtotal?: number; itemDiscount?: number; billDiscount?: number; change?: number; items: { productId: string; variantId?: string; name: string; quantity: number; price: number; cost: number; discountPerItem?: number }[] };
export type ReturnItem = { saleItemIndex: number; quantity: number; restock: boolean };
export type Refund = { creditApplied?: number; cashAmount?: number; items?: ReturnItem[]; id: string; saleId: string; createdAt: string; amount: number; note: string };
export type Movement = { id: string; productId: string; variantId?: string; variantName?: string; quantity: number; reason: 'opening' | 'sale' | 'adjustment' | 'return' | 'purchase' | 'purchase_cancel' | 'stock_count'; stockCountId?: string; purchaseId?: string; note?: string; createdAt: string; saleId?: string; refundId?: string };
export type Store = { categories?: Category[]; businessDetails?: BusinessDetails; businessPreferences?: BusinessPreferences; printerSettings?: PrinterSettings; favouriteProductIds?: string[]; stockCounts?: StockCount[]; creditPayments?: CreditPayment[]; suppliers?: Supplier[]; purchases?: Purchase[]; cashSessions?: CashSession[]; expenses?: Expense[]; customers?: Customer[]; refunds?: Refund[]; heldSales?: HeldSale[]; language?: 'en' | 'si' | 'ta'; products: Product[]; sales: Sale[]; movements: Movement[]; businessType: string; shopName: string };
export const id = () => globalThis.crypto.randomUUID();
// Monetary values are integer Sri Lankan cents, not floating-point rupees.
export const formatMoney = (cents: number) => `Rs. ${(cents / 100).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const samples: Omit<Product, 'id'>[] = [
  { name: 'Everyday cotton tee', category: 'Clothing', price: 250000, cost: 150000, stock: 24, color: 'peach', icon: 'shirt' },
  { name: 'Canvas tote bag', category: 'Accessories', price: 180000, cost: 95000, stock: 12, color: 'lavender', icon: 'bag' },
  { name: 'Classic ceramic mug', category: 'Home & living', price: 120000, cost: 65000, stock: 8, color: 'sage', icon: 'coffee' },
  { name: 'Linen notebook', category: 'Stationery', price: 85000, cost: 40000, stock: 4, color: 'butter', icon: 'book' },
  { name: 'Everyday water bottle', category: 'Accessories', price: 195000, cost: 100000, stock: 16, color: 'blue', icon: 'bottle' },
  { name: 'Natural hand cream', category: 'Beauty', price: 145000, cost: 80000, stock: 3, color: 'rose', icon: 'sparkles' },
];
export function createDemo(withSamples = true): Store {
  const products = withSamples ? samples.map(p => ({ ...p, id: id() })) : [];
  const now = new Date().toISOString();
  return { products, sales: [], movements: products.map(p => ({ id: id(), productId: p.id, quantity: p.stock, reason: 'opening', createdAt: now })), shopName: 'My little shop', businessType: 'General retail' };
}
const validMoney = (n: number, allowZero = false) => Number.isSafeInteger(n) && (allowZero ? n >= 0 : n > 0);
const validStock = (n: number) => Number.isSafeInteger(n) && n >= 0;
const findProduct = (store: Store, productId: string) => {
  const product = store.products.find(p => p.id === productId);
  if (!product) throw new Error('This product could not be found.');
  return product;
};
export function resolveLine(store: Store, line: Pick<CartLine, 'productId' | 'variantId'>) {
  const p = findProduct(store, line.productId);
  if (p.variants !== undefined) {
    const variant = p.variants.find(v => v.id === line.variantId);
    if (!variant) throw new Error('Please choose an available variation.');
    return { product: p, variant, name: `${p.name} · ${variant.name}`, price: variant.price, stock: variant.stock };
  }
  if (line.variantId) throw new Error('This variation could not be found.');
  return { product: p, variant: undefined, name: p.name, price: p.price, stock: p.stock };
}
export function parseMoneyInput(value: string): number {
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return NaN;
  const [whole, fraction = ''] = value.split('.');
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(amount) ? amount : NaN;
}
export function calculateCart(store: Store, cart: CartLine[], billDiscount = 0, taxRateBps = 0) {
  if (!cart.length) throw new Error('Add an item before completing a sale.');
  if (new Set(cart.map(line => JSON.stringify([line.productId, line.variantId ?? null]))).size !== cart.length) throw new Error('Duplicate cart items are not allowed.');
  const items = cart.map(line => {
    const selected = resolveLine(store, line);
    if (selected.product.active === false || selected.variant?.active === false) throw new Error('An item or variation in this sale is inactive. Remove it before checkout.');
    const discount = line.discountPerItem ?? 0;
    if (!Number.isSafeInteger(line.quantity) || line.quantity <= 0 || line.quantity > selected.stock) throw new Error('Please check product availability and quantities.');
    if (!validMoney(discount, true) || discount > selected.price) throw new Error('Item discount cannot be more than its price.');
    return { productId: selected.product.id, variantId: selected.variant?.id, name: selected.name, quantity: line.quantity, price: selected.price, cost: selected.product.cost, discountPerItem: discount };
  });
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemDiscount = items.reduce((sum, item) => sum + item.discountPerItem * item.quantity, 0);
  if (!Number.isSafeInteger(subtotal) || !Number.isSafeInteger(itemDiscount)) throw new Error('Sale total is too large.');
  if (!validMoney(billDiscount, true) || billDiscount > subtotal - itemDiscount) throw new Error('Bill discount cannot exceed the remaining subtotal.');
  if (!Number.isInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 10000) throw new Error('Enter a tax rate between 0 and 100%.');
  const taxable = subtotal - itemDiscount - billDiscount;
  // Half-up rounding in whole cents; BigInt avoids unsafe intermediate multiplication.
  const taxBig = (BigInt(taxable) * BigInt(taxRateBps) + 5000n) / 10000n;
  const totalBig = BigInt(taxable) + taxBig;
  if (totalBig > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Sale total is too large.');
  return { items, subtotal, itemDiscount, billDiscount, taxRateBps, tax: Number(taxBig), total: Number(totalBig) };
}
function settleSale(store: Store, total: number, tender: PaymentMethod | Tender[], customerId?: string, creditDueDate?: string) {
  const customer = customerId ? (store.customers ?? []).find(item => item.id === customerId) : undefined;
  if (customerId && (!customer || customer.archived)) throw new Error('Choose an active customer or continue without one.');
  const methods: PaymentMethod[] = store.businessPreferences?.paymentMethods ?? PAYMENT_METHODS;
  const tenders: Tender[] = typeof tender === 'string' ? (total ? [{ method: tender, amount: total }] : []) : tender;
  if (tenders.some(t => !methods.includes(t.method) || !validMoney(t.amount)) || new Set(tenders.map(t => t.method)).size !== tenders.length) throw new Error('Enter a valid amount for each different payment method.');
  const received = tenders.reduce((sum, t) => sum + t.amount, 0);
  if (!Number.isSafeInteger(received)) throw new Error('Payment total is too large.');
  if (creditDueDate !== undefined && (!customer || !validExpenseDate(creditDueDate) || received >= total)) throw new Error('Choose a customer, valid due date and an amount below the total for credit.');
  if (received < total && creditDueDate === undefined) throw new Error('The sale is not fully paid.');
  const change = Math.max(0, received - total);
  const cash = tenders.find(t => t.method === 'Cash')?.amount ?? 0;
  if (change > cash) throw new Error('Only cash can be returned as change.');
  const payments: Payment[] = tenders.map(t => t.method === 'Cash' ? { method: t.method, amount: t.amount - change, tendered: t.amount } : { ...t });
  return { customer, tenders, payments, change };
}
export function completeSale(store: Store, cart: CartLine[], tender: PaymentMethod | Tender[], now = new Date(), billDiscount = 0, taxRateBps = 0, customerId?: string, creditDueDate?: string): Store {
  const { items, subtotal, itemDiscount, tax, total } = calculateCart(store, cart, billDiscount, taxRateBps);
  if (store.businessPreferences?.taxEnabled === false && taxRateBps !== 0) throw new Error('Tax calculations are disabled in business preferences.');
  const { customer, tenders, payments, change } = settleSale(store, total, tender, customerId, creditDueDate);
  const sale: Sale = { ...(creditDueDate ? { creditDueDate } : {}), ...(customer ? { customerId: customer.id, customerName: customer.name } : {}), id: id(), createdAt: now.toISOString(), subtotal, itemDiscount, billDiscount, taxRateBps, tax, total, payment: tenders.length === 0 ? 'No payment' : tenders.length === 1 ? tenders[0].method : 'Split', payments, change, items };
  const products = store.products.map(p => {
    const lines = cart.filter(line => line.productId === p.id);
    if (!lines.length) return p;
    if (p.variants !== undefined) {
      const variants = p.variants.map(v => ({ ...v, stock: v.stock - (lines.find(line => line.variantId === v.id)?.quantity ?? 0) }));
      return { ...p, variants, stock: variants.reduce((sum, v) => sum + v.stock, 0) };
    }
    return { ...p, stock: p.stock - lines[0].quantity };
  });
  const next = { ...store, sales: [sale, ...store.sales], products, movements: [...store.movements, ...items.map(item => ({ id: id(), productId: item.productId, variantId: item.variantId, variantName: item.variantId ? resolveLine(store, { productId: item.productId, variantId: item.variantId }).variant?.name : undefined, quantity: -item.quantity, reason: 'sale' as const, saleId: sale.id, createdAt: sale.createdAt }))] };
  return linkCashSale(next, sale);
}
/** Manual bills are amount-only demo records. They never create or change stock. */
export function completeManualBill(store: Store, amount: number, description: string, tender: PaymentMethod | Tender[], customerId?: string, now = new Date()): Store {
  if (!validMoney(amount)) throw new Error('Enter a valid amount greater than zero.');
  const memo = description.trim();
  if (memo.length > 120 || /[\u0000-\u001f\u007f]/.test(memo)) throw new Error('Use a description of up to 120 characters without control characters.');
  const { customer, tenders, payments, change } = settleSale(store, amount, tender, customerId);
  const sale: Sale = { kind: 'manual', manualAmount: amount, manualDescription: memo, ...(customer ? { customerId: customer.id, customerName: customer.name } : {}), id: id(), createdAt: now.toISOString(), subtotal: amount, itemDiscount: 0, billDiscount: 0, taxRateBps: 0, tax: 0, total: amount, payment: tenders.length === 1 ? tenders[0].method : 'Split', payments, change, items: [] };
  return linkCashSale({ ...store, sales: [sale, ...store.sales] }, sale);
}
export function validManualSale(sale: Sale): boolean {
  if (sale.kind !== 'manual') return sale.kind === undefined && sale.manualAmount === undefined && sale.manualDescription === undefined;
  if (!validMoney(sale.manualAmount as number) || sale.total !== sale.manualAmount || sale.subtotal !== sale.manualAmount || sale.itemDiscount !== 0 || sale.billDiscount !== 0 || sale.tax !== 0 || sale.taxRateBps !== 0 || sale.creditDueDate !== undefined || !Array.isArray(sale.items) || sale.items.length !== 0 || typeof sale.manualDescription !== 'string' || sale.manualDescription !== sale.manualDescription.trim() || sale.manualDescription.length > 120 || /[\u0000-\u001f\u007f]/.test(sale.manualDescription)) return false;
  if (!Array.isArray(sale.payments) || !sale.payments.length || sale.payments.length > PAYMENT_METHODS.length || sale.payments.some(p => !p || typeof p !== 'object') || new Set(sale.payments.map(p => p.method)).size !== sale.payments.length || sale.payments.some(p => !PAYMENT_METHODS.includes(p.method) || !Number.isSafeInteger(p.amount) || p.amount < 0 || (p.tendered !== undefined && (p.method !== 'Cash' || !Number.isSafeInteger(p.tendered) || p.tendered < p.amount)))) return false;
  const paid = sale.payments.reduce((sum, p) => sum + p.amount, 0);
  const change = sale.payments.reduce((sum, p) => sum + (p.tendered ?? p.amount) - p.amount, 0);
  return Number.isSafeInteger(paid) && paid === sale.total && Number.isSafeInteger(change) && change === sale.change && sale.payment === (sale.payments.length === 1 ? sale.payments[0].method : 'Split') && ((sale.customerId === undefined) === (sale.customerName === undefined));
}
/** Record a whole-sale demo refund and restock all items together. No payment is processed. */
export function refundSale(store: Store, saleId: string, reason: string, now = new Date(), cashAmount = 0): Store {
  const sale = store.sales.find(item => item.id === saleId);
  if (!sale) throw new Error('This sale could not be found.');
  if (sale.kind === 'manual') throw new Error('Manual bill refunds are not supported in this demo.');
  if ((store.refunds ?? []).some(item => item.saleId === saleId)) throw new Error('This sale has already been refunded.');
  const note = reason.trim();
  if (!note || note.length > 120 || /[\u0000-\u001f\u007f]/.test(note)) throw new Error('Enter a reason of up to 120 characters.');
  const stamp = now.toISOString();
  const creditApplied = Math.min(creditBalance(store, sale), sale.total);
  if (!Number.isSafeInteger(cashAmount) || cashAmount < 0 || cashAmount > sale.total - creditApplied) throw new Error('Cash refund cannot exceed the paid portion of this return.');
  const refund: Refund = { id: id(), saleId, createdAt: stamp, amount: sale.total, note, ...(creditApplied ? { creditApplied } : {}), cashAmount };
  // Resolve and aggregate before changing anything; historical names and prices stay unchanged.
  const quantities = new Map<string, { productId: string; variantId?: string; quantity: number; variantName?: string }>();
  for (const item of sale.items) {
    const selected = resolveLine(store, item);
    const key = JSON.stringify([item.productId, item.variantId ?? null]);
    const quantity = (quantities.get(key)?.quantity ?? 0) + item.quantity;
    if (!Number.isSafeInteger(quantity) || quantity <= 0 || !validStock(selected.stock + quantity)) throw new Error('Returned quantity would make stock invalid.');
    quantities.set(key, { productId: item.productId, variantId: item.variantId, variantName: selected.variant?.name, quantity });
  }
  const products = store.products.map(product => {
    const lines = [...quantities.values()].filter(item => item.productId === product.id);
    if (!lines.length) return product;
    const amount = lines.reduce((sum, item) => sum + item.quantity, 0);
    if (!validStock(product.stock + amount)) throw new Error('Returned quantity would make stock too large.');
    return { ...product, stock: product.stock + amount, ...(product.variants !== undefined ? { variants: product.variants.map(variant => ({ ...variant, stock: variant.stock + (lines.find(item => item.variantId === variant.id)?.quantity ?? 0) })) } : {}) };
  });
  const movements: Movement[] = [...quantities.values()].map(item => ({ id: id(), ...item, reason: 'return', note, createdAt: stamp, saleId, refundId: refund.id }));
  return linkCashRefund({ ...store, products, movements: [...store.movements, ...movements], refunds: [refund, ...(store.refunds ?? [])] }, refund);
}
/** Record selected returned quantities; payment is not processed. */
export function partialRefundSale(store: Store, saleId: string, items: ReturnItem[], reason: string, now = new Date(), cashAmount = 0): Store {
  const sale = store.sales.find(item => item.id === saleId);
  if (!sale) throw new Error('This sale could not be found.');
  if (sale.kind === 'manual') throw new Error('Manual bill refunds are not supported in this demo.');
  const note = reason.trim();
  if (!note || note.length > 120 || /[\u0000-\u001f\u007f]/.test(note)) throw new Error('Enter a reason of up to 120 characters.');
  const { amount } = quoteReturn(sale, store.refunds ?? [], items);
  const stamp = now.toISOString();
  const creditApplied = Math.min(creditBalance(store, sale), amount);
  if (!Number.isSafeInteger(cashAmount) || cashAmount < 0 || cashAmount > amount - creditApplied) throw new Error('Cash refund cannot exceed the paid portion of this return.');
  const refund: Refund = { id: id(), saleId, createdAt: stamp, amount, note, items: items.map(item => ({ ...item })), ...(creditApplied ? { creditApplied } : {}), cashAmount };
  const quantities = new Map<string, { productId: string; variantId?: string; quantity: number; variantName?: string }>();
  for (const entry of items) {
    if (!entry.restock) continue;
    const line = sale.items[entry.saleItemIndex];
    const selected = resolveLine(store, line);
    const key = JSON.stringify([line.productId, line.variantId ?? null]);
    const quantity = (quantities.get(key)?.quantity ?? 0) + entry.quantity;
    if (!Number.isSafeInteger(quantity) || !validStock(selected.stock + quantity)) throw new Error('Returned quantity would make stock invalid.');
    quantities.set(key, { productId: line.productId, variantId: line.variantId, variantName: selected.variant?.name, quantity });
  }
  const products = store.products.map(product => {
    const lines = [...quantities.values()].filter(item => item.productId === product.id);
    if (!lines.length) return product;
    const amount = lines.reduce((sum, item) => sum + item.quantity, 0);
    if (!validStock(product.stock + amount)) throw new Error('Returned quantity would make stock too large.');
    return { ...product, stock: product.stock + amount, ...(product.variants !== undefined ? { variants: product.variants.map(variant => ({ ...variant, stock: variant.stock + (lines.find(item => item.variantId === variant.id)?.quantity ?? 0) })) } : {}) };
  });
  const movements: Movement[] = [...quantities.values()].map(item => ({ id: id(), ...item, reason: 'return', note, createdAt: stamp, saleId, refundId: refund.id }));
  return linkCashRefund({ ...store, products, movements: [...store.movements, ...movements], refunds: [refund, ...(store.refunds ?? [])] }, refund);
}
/** Held baskets do not reserve stock or freeze prices. */
export function holdSale(store: Store, cart: CartLine[], label: string, existingId?: string, now = new Date()): Store {
  if (!cart.length || cart.length > 100) throw new Error('Hold between 1 and 100 different items.');
  if (cart.some(line => line.discountPerItem)) throw new Error('Discounts are applied at payment and cannot be saved in a held basket.');
  calculateCart(store, cart);
  const title = label.trim() || 'Held sale';
  if (title.length > 80 || /[\u0000-\u001f\u007f]/.test(title)) throw new Error('Use a label of up to 80 characters.');
  const held = store.heldSales ?? [];
  const existing = existingId ? held.find(item => item.id === existingId) : undefined;
  if (existingId && !existing) throw new Error('This held sale no longer exists.');
  if (!existing && held.length >= 100) throw new Error('You can hold up to 100 sales.');
  const stamp = now.toISOString();
  const draft: HeldSale = { id: existing?.id ?? id(), label: title, createdAt: existing?.createdAt ?? stamp, updatedAt: stamp, items: cart.map(({ productId, variantId, quantity }) => ({ productId, ...(variantId ? { variantId } : {}), quantity })) };
  return { ...store, heldSales: [draft, ...held.filter(item => item.id !== existingId)] };
}
export function resumeHeldSale(store: Store, heldId: string): CartLine[] {
  const draft = (store.heldSales ?? []).find(item => item.id === heldId);
  if (!draft) throw new Error('This held sale no longer exists.');
  try { calculateCart(store, draft.items); } catch { throw new Error('This held sale cannot be resumed: an item is missing, inactive, or has insufficient stock. Check inventory or delete the held sale.'); }
  return draft.items.map(line => ({ ...line }));
}
export function deleteHeldSale(store: Store, heldId: string): Store {
  const held = store.heldSales ?? [];
  if (!held.some(item => item.id === heldId)) throw new Error('This held sale no longer exists.');
  return { ...store, heldSales: held.filter(item => item.id !== heldId) };
}
export function completeHeldSale(store: Store, cart: CartLine[], tender: PaymentMethod | Tender[], heldId: string | null, now = new Date(), billDiscount = 0, taxRateBps = 0, customerId?: string, creditDueDate?: string): Store {
  if (heldId && !(store.heldSales ?? []).some(item => item.id === heldId)) throw new Error('This held sale no longer exists. Reload before completing the sale.');
  const completed = completeSale(store, cart, tender, now, billDiscount, taxRateBps, customerId, creditDueDate);
  return heldId ? deleteHeldSale(completed, heldId) : completed;
}
export function normalizeAttributes(attributes: ProductAttribute[]): ProductAttribute[] {
  if (attributes.length > 20) throw new Error('Use no more than 20 product details.');
  const result: ProductAttribute[] = [];
  for (const item of attributes) {
    const name = item.name.trim(); const value = item.value.trim();
    if (!name && !value) continue;
    if (!name) throw new Error('Give each product detail a name.');
    if (!value) continue;
    if (name.length > 60 || value.length > 160) throw new Error('Product detail is too long.');
    if (result.some(a => a.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new Error('Each product detail must have a different name.');
    result.push({ name, value });
  }
  return result;
}

function code(value: string | undefined, max: number, label: string): string {
  const result = (value ?? '').trim();
  if (result.length > max || /[\u0000-\u001f\u007f]/.test(result)) throw new Error(`${label} is too long or contains control characters.`);
  return result;
}
/** Returns all exact matches; callers must not guess when older data has duplicates. */
export function lookupBarcode(store: Store, input: string): { product: Product; variant?: Variant }[] {
  const barcode = code(input, 80, 'Barcode');
  if (!barcode) return [];
  return store.products.flatMap(product => product.variants !== undefined
    ? product.variants.filter(variant => variant.barcode?.trim() === barcode).map(variant => ({ product, variant }))
    : product.barcode?.trim() === barcode ? [{ product }] : []);
}
function validateBarcode(store: Store, barcode: string, except?: { productId: string; variantId?: string }) {
  if (barcode && lookupBarcode(store, barcode).some(match => match.product.id !== except?.productId || match.variant?.id !== except?.variantId))
    throw new Error('This barcode is already used by another product or variation.');
}
export function validateProductImage(image: string | undefined): boolean {
  return !image || (image.length <= 200_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image));
}
export function validProductDescription(value: unknown): value is string { return typeof value === 'string' && value.length <= 500 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value); }
export function addProduct(store: Store, fields: Omit<Product, 'id'>): Store {
  if (!fields.name.trim() || !validMoney(fields.price) || !validMoney(fields.cost, true) || !validStock(fields.stock) || (fields.variants !== undefined && (fields.variants.length !== 0 || fields.stock !== 0))) throw new Error('Enter a name, valid prices and a whole stock quantity.');
  if ((fields.description !== undefined && !validProductDescription(fields.description)) || !validateProductImage(fields.image) || (fields.active !== undefined && typeof fields.active !== 'boolean') || (fields.lowStockThreshold !== undefined && (!Number.isSafeInteger(fields.lowStockThreshold) || fields.lowStockThreshold < 0 || fields.lowStockThreshold > 1000000))) throw new Error('Invalid product image, status or low-stock threshold.');
  const category = code(fields.category, 50, 'Category') || 'General';
  if (category.toLocaleLowerCase() === 'all') throw new Error('All is reserved for the category filter.');
  const sku = code(fields.sku, 50, 'SKU'); const barcode = code(fields.barcode, 80, 'Barcode');
  if (fields.variants !== undefined && (sku || barcode)) throw new Error('Set codes on each variation instead of the product.');
  validateBarcode(store, barcode);
  const product = { ...fields, ...(fields.variants === undefined && (sku || barcode) ? { sku, barcode } : {}), ...(fields.attributes ? { attributes: normalizeAttributes(fields.attributes) } : {}), name: fields.name.trim(), category, id: id() };
  const opening = fields.variants === undefined ? [{ id: id(), productId: product.id, quantity: product.stock, reason: 'opening' as const, createdAt: new Date().toISOString() }] : [];
  return { ...store, products: [product, ...store.products], movements: [...store.movements, ...opening] };
}
/** Remove only unused zero-stock products; keep anything that has an audit trail. */
export function deleteUnusedProduct(store: Store, productId: string, currentCart: CartLine[] = []): Store {
  const p = findProduct(store, productId);
  if ((store.stockCounts ?? []).some(count => count.items.some(line => line.productId === productId))) throw new Error('Products with stock-count history cannot be deleted. Set the product inactive instead.');
  if (p.stock !== 0 || p.variants?.some(v => v.stock !== 0)) throw new Error('Only products with zero stock can be deleted. Set the product inactive instead to keep its history.');
  if (currentCart.some(line => line.productId === productId) || (store.heldSales ?? []).some(held => held.items.some(line => line.productId === productId))) throw new Error('Remove this product from the current and held baskets first.');
  if (store.sales.some(sale => sale.items.some(item => item.productId === productId)) || store.movements.some(m => m.productId === productId && (m.reason !== 'opening' || m.quantity !== 0))) throw new Error('Products with sales or stock history cannot be deleted. Set the product inactive instead.');
  return { ...store, products: store.products.filter(item => item.id !== productId), movements: store.movements.filter(m => m.productId !== productId), ...(store.favouriteProductIds !== undefined ? { favouriteProductIds: store.favouriteProductIds.filter(id => id !== productId) } : {}) };
}
export function updateProduct(store: Store, productId: string, fields: Pick<Product, 'name' | 'category' | 'price' | 'cost'> & { attributes?: ProductAttribute[]; sku?: string; barcode?: string; active?: boolean; image?: string; lowStockThreshold?: number; description?: string }): Store {
  const p = findProduct(store, productId);
  if (!fields.name.trim() || !validMoney(fields.price) || !validMoney(fields.cost, true)) throw new Error('Enter a name and valid prices.');
  if ((fields.description !== undefined && !validProductDescription(fields.description)) || !validateProductImage(fields.image) || (fields.active !== undefined && typeof fields.active !== 'boolean') || (fields.lowStockThreshold !== undefined && (!Number.isSafeInteger(fields.lowStockThreshold) || fields.lowStockThreshold < 0 || fields.lowStockThreshold > 1000000))) throw new Error('Invalid product image, status or low-stock threshold.');
  const category = code(fields.category, 50, 'Category') || 'General';
  if (category.toLocaleLowerCase() === 'all' && p.category.trim().toLocaleLowerCase() !== 'all') throw new Error('All is reserved for the category filter.');
  const sku = code(fields.sku ?? p.sku, 50, 'SKU'); const barcode = code(fields.barcode ?? p.barcode, 80, 'Barcode');
  if (p.variants !== undefined && (sku || barcode)) throw new Error('Set codes on each variation instead of the product.');
  if (barcode !== (p.barcode ?? '').trim()) validateBarcode(store, barcode, { productId });
  return { ...store, products: store.products.map(item => item.id === p.id ? { ...item, ...fields, ...(p.variants === undefined && (fields.sku !== undefined || fields.barcode !== undefined) ? { sku, barcode } : {}), ...(fields.attributes ? { attributes: normalizeAttributes(fields.attributes) } : {}), name: fields.name.trim(), category } : item) };
}
export function addVariant(store: Store, productId: string, fields: Omit<Variant, 'id'>): Store {
  const p = findProduct(store, productId);
  if (p.variants === undefined) throw new Error('This product does not use variations.');
  if (!fields.name.trim() || !validMoney(fields.price) || !validStock(fields.stock) || (fields.active !== undefined && typeof fields.active !== 'boolean')) throw new Error('Enter a variation name, valid price, status and whole stock quantity.');
  if (p.variants.some(v => v.name.toLowerCase() === fields.name.trim().toLowerCase())) throw new Error('A variation with this name already exists.');
  if (!Number.isSafeInteger(p.stock + fields.stock)) throw new Error('Total stock is too large.');
  const sku = code(fields.sku, 50, 'SKU'); const barcode = code(fields.barcode, 80, 'Barcode');
  validateBarcode(store, barcode);
  const options = fields.options ? normalizeAttributes(fields.options) : undefined;
  if (fields.options && (!options?.length || options.length > 3 || options.length !== fields.options.length)) throw new Error('Invalid variation options.');
  const variant = { ...fields, ...(options ? { options } : {}), name: fields.name.trim(), sku, barcode, id: id() };
  const updated = { ...p, variants: [...p.variants, variant], stock: p.stock + variant.stock };
  return { ...store, products: store.products.map(item => item.id === p.id ? updated : item), movements: [...store.movements, { id: id(), productId, variantId: variant.id, variantName: variant.name, quantity: variant.stock, reason: 'opening', createdAt: new Date().toISOString() }] };
}
/** Duplicate catalogue metadata without carrying codes, stock, history or basket links. */
export function duplicateProduct(store: Store, productId: string): Store {
  const original = findProduct(store, productId);
  const { id: _id, variants, sku: _sku, barcode: _barcode, stock: _stock, active: _active, name, ...metadata } = original;
  let next = addProduct(store, { ...metadata, name: `${name.slice(0, 93)} (copy)`, stock: 0, active: true, ...(variants === undefined ? {} : { variants: [] }) });
  const newId = next.products[0].id;
  for (const variant of variants ?? []) next = addVariant(next, newId, { name: variant.name, price: variant.price, stock: 0, sku: '', barcode: '', ...(variant.options ? { options: variant.options.map(option => ({ ...option })) } : {}), ...(variant.active === false ? { active: false } : {}) });
  return next;
}
export function updateVariant(store: Store, productId: string, variantId: string, fields: Pick<Variant, 'name' | 'price' | 'sku' | 'barcode'> & { options?: ProductAttribute[]; active?: boolean }): Store {
  const p = findProduct(store, productId);
  const variant = p.variants?.find(v => v.id === variantId);
  if (!variant || p.variants === undefined) throw new Error('This variation could not be found.');
  if (!fields.name.trim() || !validMoney(fields.price) || (fields.active !== undefined && typeof fields.active !== 'boolean')) throw new Error('Enter a variation name, valid price and status.');
  if (p.variants.some(v => v.id !== variantId && v.name.toLowerCase() === fields.name.trim().toLowerCase())) throw new Error('A variation with this name already exists.');
  const sku = code(fields.sku, 50, 'SKU'); const barcode = code(fields.barcode, 80, 'Barcode');
  if (barcode !== (variant.barcode ?? '').trim()) validateBarcode(store, barcode, { productId, variantId });
  let options: ProductAttribute[] | undefined;
  if (fields.options !== undefined) {
    options = normalizeAttributes(fields.options);
    if (options.length > 3 || options.length !== fields.options.length) throw new Error('Use up to three complete, distinct variation type/value pairs.');
  }
  const variants = p.variants.map(v => v.id === variantId ? { ...v, ...fields, name: fields.name.trim(), sku, barcode, ...(fields.options !== undefined ? { options: options?.length ? options : undefined } : v.options && fields.name.trim() !== v.name ? { options: undefined } : {}) } : v);
  return { ...store, products: store.products.map(item => item.id === p.id ? { ...p, variants } : item) };
}
export function adjustStock(store: Store, productId: string, variantId: string | undefined, quantity: number, note: string): Store {
  const selected = resolveLine(store, { productId, variantId });
  if (!Number.isSafeInteger(quantity) || quantity === 0 || !validStock(selected.stock + quantity)) throw new Error('Enter a whole-number change that does not make stock negative.');
  if (!note.trim()) throw new Error('Please explain why stock changed.');
  const p = selected.product;
  const variants = p.variants?.map(v => v.id === variantId ? { ...v, stock: v.stock + quantity } : v);
  const updated = { ...p, stock: p.stock + quantity, ...(variants !== undefined ? { variants } : {}) };
  if (!validStock(updated.stock)) throw new Error('Total stock is too large.');
  const movement: Movement = { id: id(), productId, variantId, variantName: selected.variant?.name, quantity, reason: 'adjustment', note: note.trim(), createdAt: new Date().toISOString() };
  return { ...store, products: store.products.map(item => item.id === p.id ? updated : item), movements: [...store.movements, movement] };
}
/** Set counted stock by appending the difference as an adjustment, never rewriting stock history. */
export function countStock(store: Store, productId: string, variantId: string | undefined, counted: number, reason: string): Store {
  if (!Number.isSafeInteger(counted) || counted < 0) throw new Error('Enter a non-negative whole-number count.');
  const selected = resolveLine(store, { productId, variantId });
  const memo = reason.trim();
  if (!memo || memo.length > 100 || /[\u0000-\u001f\u007f]/.test(memo)) throw new Error('Enter a reason for the count.');
  const difference = counted - selected.stock;
  if (!Number.isSafeInteger(difference)) throw new Error('Count is too large.');
  if (!difference) throw new Error('Count matches current stock; no adjustment was recorded.');
  return adjustStock(store, productId, variantId, difference, `Stock count: ${memo}`);
}
export const isToday = (value: string, now = new Date()) => new Date(value).toDateString() === now.toDateString();
