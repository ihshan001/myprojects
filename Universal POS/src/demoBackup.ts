import { validCategories, type Category } from './categories.ts';
import { validBusinessDetails, validBusinessPreferences, type BusinessDetails, type BusinessPreferences } from './workspaceSettings.ts';
import { z } from 'zod';
import { validManualSale, validProductDescription, validateProductImage, type Sale, type Store } from './domain.ts';
import { buildVariantNames } from './variantBuilder.ts';
import { quoteReturn } from './returns.ts';
import { validCreditData, type CreditPayment } from './credit.ts';
import { validSupplierData, type Supplier, type Purchase } from './suppliers.ts';
import { validCashLinks, validCashSessions, type CashSession } from './cashRegister.ts';
import { validPrinterSettings, type PrinterSettings } from './printerSettings.ts';
import { validFavourites } from './quickSale.ts';
import { validStockCounts, type StockCount } from './stockCounts.ts';
import { validExpenseAttachment } from './expenseAttachment.ts';
import { EXPENSE_LIMIT, EXPENSE_MAX_CENTS, validExpenseDate } from './expenses.ts';

export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const nonNegative = z.number().int().nonnegative().safe();
const positive = z.number().int().positive().safe();
const text = z.string().max(1000);
const identifier = z.string().min(1).max(120);
const date = z.string().max(80).refine(value => Number.isFinite(Date.parse(value)));
const methods = z.enum(['Cash', 'Card', 'Bank transfer', 'QR payment', 'Other']);
const variant = z.object({ active: z.boolean().optional(), id: identifier, name: text.min(1), price: positive, stock: nonNegative, sku: text, barcode: text, options: z.array(z.object({ name: text.min(1).max(60), value: text.min(1).max(160) }).strict()).min(1).max(3).optional() }).strict();
const axis = z.object({ name: z.string().min(1).max(30), values: z.array(z.string().min(1).max(30)).min(1).max(10) }).strict();
const product = z.object({ description: z.string().refine(validProductDescription).optional(), lowStockThreshold: nonNegative.max(1000000).optional(), variantAxes: z.array(axis).min(1).max(3).optional(), id: identifier, name: text.min(1), category: text, price: positive, cost: nonNegative, stock: nonNegative, color: text, icon: text, active: z.boolean().optional(), image: z.string().refine(validateProductImage).optional(), sku: text.optional(), barcode: text.optional(), attributes: z.array(z.object({ name: text, value: text }).strict()).max(20).optional(), variants: z.array(variant).max(10000).optional() }).strict().refine(p => !p.variants || (Number.isSafeInteger(p.variants.reduce((n, v) => n + v.stock, 0)) && p.stock === p.variants.reduce((n, v) => n + v.stock, 0)), 'Variation stock does not match product stock.');
const payment = z.object({ method: methods, amount: nonNegative, tendered: nonNegative.optional() }).strict();
const saleItem = z.object({ productId: identifier, variantId: identifier.optional(), name: text, quantity: positive, price: positive, cost: nonNegative, discountPerItem: nonNegative.optional() }).strict();
const sale = z.object({ kind: z.literal('manual').optional(), manualAmount: positive.optional(), manualDescription: z.string().max(120).optional(), creditDueDate: z.string().refine(validExpenseDate).optional(), customerId: identifier.optional(), customerName: z.string().min(1).max(100).refine(value => value === value.trim() && !/[\u0000-\u001f\u007f]/.test(value)).optional(), id: identifier, createdAt: date, total: nonNegative, payment: z.union([methods, z.literal('Split'), z.literal('No payment')]), payments: z.array(payment).max(5).optional(), taxRateBps: z.number().int().min(0).max(10000).optional(), tax: nonNegative.optional(), subtotal: nonNegative.optional(), itemDiscount: nonNegative.optional(), billDiscount: nonNegative.optional(), change: nonNegative.optional(), items: z.array(saleItem).max(10000) }).strict().superRefine((s, ctx) => {
  const issue = () => ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Sale totals are inconsistent.' });
  if (!validManualSale(s as Sale) || (s.kind !== 'manual' && !s.items.length)) { issue(); return; }
  let subtotal = s.kind === 'manual' ? s.manualAmount! : 0; let discounts = 0;
  for (const item of s.items) {
    if ((item.discountPerItem ?? 0) > item.price) { issue(); return; }
    subtotal += item.price * item.quantity;
    discounts += (item.discountPerItem ?? 0) * item.quantity;
  }
  if (!Number.isSafeInteger(subtotal) || !Number.isSafeInteger(discounts) || (s.taxRateBps === undefined) !== (s.tax === undefined) || subtotal - discounts - (s.billDiscount ?? 0) < 0) { issue(); return; }
  const taxable = subtotal - discounts - (s.billDiscount ?? 0);
  const expectedTax = Number((BigInt(taxable) * BigInt(s.taxRateBps ?? 0) + 5000n) / 10000n);
  if (!Number.isSafeInteger(taxable + expectedTax) || (s.tax ?? 0) !== expectedTax || taxable + expectedTax !== s.total || (s.subtotal !== undefined && s.subtotal !== subtotal) || (s.itemDiscount !== undefined && s.itemDiscount !== discounts)) { issue(); return; }
  if ((s.customerId === undefined) !== (s.customerName === undefined)) issue();
  if (s.payments && s.payment !== (s.payments.length === 0 ? 'No payment' : s.payments.length === 1 ? s.payments[0].method : 'Split')) issue();
  if (s.payments && (new Set(s.payments.map(p => p.method)).size !== s.payments.length || (s.creditDueDate ? s.payments.reduce((n, p) => n + p.amount, 0) >= s.total : s.payments.reduce((n, p) => n + p.amount, 0) !== s.total) || s.payments.some(p => p.tendered !== undefined && (p.method !== 'Cash' || p.tendered < p.amount)) || s.payments.reduce((n, p) => n + ((p.tendered ?? p.amount) - p.amount), 0) !== (s.change ?? 0))) issue();
});
const movement = z.object({ id: identifier, productId: identifier, variantId: identifier.optional(), variantName: text.optional(), quantity: z.number().int().safe(), reason: z.enum(['opening', 'sale', 'adjustment', 'return', 'purchase', 'purchase_cancel', 'stock_count']), stockCountId: identifier.optional(), purchaseId: identifier.optional(), note: text.optional(), createdAt: date, saleId: identifier.optional(), refundId: identifier.optional() }).strict();
const returnItem = z.object({ saleItemIndex: nonNegative, quantity: positive, restock: z.boolean() }).strict();
const refund = z.object({ creditApplied: nonNegative.optional(), cashAmount: nonNegative.optional(), items: z.array(returnItem).min(1).max(10000).optional(), id: identifier, saleId: identifier, createdAt: date, amount: nonNegative, note: z.string().min(1).max(120) }).strict();
const heldItem = z.object({ productId: identifier, variantId: identifier.optional(), quantity: positive }).strict();
const heldSale = z.object({ id: identifier, label: z.string().min(1).max(80), createdAt: date, updatedAt: date, items: z.array(heldItem).min(1).max(100) }).strict().superRefine((held, ctx) => {
  if (new Set(held.items.map(item => JSON.stringify([item.productId, item.variantId ?? null]))).size !== held.items.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Duplicate held-sale lines.' });
});
const customerField = (max: number) => z.string().max(max).refine(value => value === value.trim() && !/[\u0000-\u001f\u007f]/.test(value));
const customer = z.object({ id: identifier, name: customerField(100).refine(value => value.length > 0), phone: customerField(40), address: customerField(200), note: customerField(500), archived: z.boolean(), createdAt: date, updatedAt: date }).strict();
const expense = z.object({ reversal: z.object({ id: identifier, reason: customerField(120).refine(v => v.length > 0), date: z.string().refine(validExpenseDate), createdAt: date }).strict().optional(), attachment: z.string().refine(validExpenseAttachment).optional(), id: identifier, description: customerField(120).refine(v => v.length > 0), category: customerField(60).refine(v => v.length > 0), amount: positive.max(EXPENSE_MAX_CENTS), date: z.string().refine(validExpenseDate), method: methods, note: customerField(500), createdAt: date, updatedAt: date }).strict();
const storeSchema = z.object({ categories: z.custom<Category[]>(validCategories).optional(), businessDetails: z.custom<BusinessDetails>(validBusinessDetails).optional(), businessPreferences: z.custom<BusinessPreferences>(validBusinessPreferences).optional(), printerSettings: z.custom<PrinterSettings>(validPrinterSettings).optional(), favouriteProductIds: z.array(identifier).max(50).optional(), stockCounts: z.custom<StockCount[]>(v => Array.isArray(v)).optional(), creditPayments: z.custom<CreditPayment[]>((v) => Array.isArray(v)).optional(), suppliers: z.custom<Supplier[]>((v) => Array.isArray(v)).optional(), purchases: z.custom<Purchase[]>((v) => Array.isArray(v)).optional(), cashSessions: z.custom<CashSession[]>(validCashSessions).optional(), expenses: z.array(expense).max(EXPENSE_LIMIT).optional(), customers: z.array(customer).max(5000).optional(), refunds: z.array(refund).max(100000).optional(), heldSales: z.array(heldSale).max(100).optional(), language: z.enum(['en', 'si', 'ta']).optional(), products: z.array(product).max(50000), sales: z.array(sale).max(100000), movements: z.array(movement).max(200000), businessType: text, shopName: text }).strict().superRefine((s, ctx) => {
  if (!validFavourites(s as Store)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid favourite products.' });
  if (!validStockCounts(s as Store)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid stock-count records.' });
  if (!validCreditData(s as Store)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid credit records.' });
  if (s.expenses?.some(e => e.reversal && e.reversal.date < e.date)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid expense reversal date.' });
  if (!validCashLinks(s as Store)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid cash sale link.' });
  if (!validSupplierData(s as Store)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid supplier or purchase records.' });
  for (const [label, items] of [['product', s.products], ['sale', s.sales], ['movement', s.movements]] as const) {
    if (new Set(items.map(i => i.id)).size !== items.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Duplicate ${label} IDs.` });
  }
  if (s.expenses && new Set(s.expenses.map(e => e.id)).size !== s.expenses.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Duplicate expense IDs.' });
  if (s.customers && new Set(s.customers.map(c => c.id)).size !== s.customers.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Duplicate customer IDs.' });
  const customerIds = new Set((s.customers ?? []).map(customer => customer.id));
  for (const sale of s.sales) if (sale.customerId && !customerIds.has(sale.customerId)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Sale customer does not exist.' });
  const saleById = new Map(s.sales.map(sale => [sale.id, sale]));
  const manualIds = new Set(s.sales.filter(sale => sale.kind === 'manual').map(sale => sale.id));
  if ((s.refunds ?? []).some(refund => manualIds.has(refund.saleId)) || s.movements.some(movement => movement.saleId && manualIds.has(movement.saleId))) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Manual bills cannot have refunds or inventory movements.' });
  const refundsById = new Map((s.refunds ?? []).map(refund => [refund.id, refund]));
  if (refundsById.size !== (s.refunds ?? []).length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Duplicate refund IDs.' });
  const returnedByRefund = new Map<string, Map<string, number>>();
  for (const m of s.movements) {
    if (m.reason !== 'return' && !m.refundId) continue;
    const refund = m.refundId ? refundsById.get(m.refundId) : undefined;
    if (m.reason !== 'return' || !refund || m.saleId !== refund.saleId || m.quantity <= 0) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid return movement.' }); continue; }
    const actual = returnedByRefund.get(refund.id) ?? new Map<string, number>();
    const key = JSON.stringify([m.productId, m.variantId ?? null]);
    actual.set(key, (actual.get(key) ?? 0) + m.quantity); returnedByRefund.set(refund.id, actual);
  }
  const previousBySale = new Map<string, typeof s.refunds>();
  // Records are prepended on creation; validate cumulative quantities in commit order.
  for (const refund of [...(s.refunds ?? [])].reverse()) {
    const original = saleById.get(refund.saleId);
    if (!original) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Refund does not match its sale.' }); continue; }
    const previous = previousBySale.get(refund.saleId) ?? [];
    const entries = refund.items ?? original.items.map((item, saleItemIndex) => ({ saleItemIndex, quantity: item.quantity, restock: true }));
    try { if (quoteReturn(original, previous, entries).amount !== refund.amount) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Refund amount is inconsistent.' }); }
    catch { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid refund quantities.' }); }
    const expected = new Map<string, number>();
    for (const entry of entries) {
      const item = original.items[entry.saleItemIndex];
      if (!item || !entry.restock) continue;
      const key = JSON.stringify([item.productId, item.variantId ?? null]);
      expected.set(key, (expected.get(key) ?? 0) + entry.quantity);
    }
    const actual = returnedByRefund.get(refund.id) ?? new Map<string, number>();
    if (expected.size !== actual.size || [...expected].some(([key, quantity]) => actual.get(key) !== quantity)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Refund stock movements do not match the return.' });
    previous.push(refund); previousBySale.set(refund.saleId, previous);
  }
  if (s.heldSales && new Set(s.heldSales.map(h => h.id)).size !== s.heldSales.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Duplicate held-sale IDs.' });
  for (const p of s.products) {
    if (p.variants && new Set(p.variants.map(v => v.id)).size !== p.variants.length) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Duplicate variation IDs.' });
    if (p.variantAxes) {
      if (!p.variants) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Variation types require variations.' });
      try { buildVariantNames(p.variantAxes); } catch { ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid variation types.' }); }
    }
  }
});
const envelope = z.object({ format: z.literal('universal-pos-demo-backup'), version: z.literal(1), createdAt: date, checksum: z.string().regex(/^[0-9a-f]{64}$/), data: z.unknown() }).strict();
async function checksum(data: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
export async function exportDemoBackup(store: Store, now = new Date()): Promise<string> {
  const validated = storeSchema.safeParse(store);
  if (!validated.success) throw new Error('This demo contains data that cannot be exported safely.');
  const data = validated.data;
  const payload = { format: 'universal-pos-demo-backup', version: 1, createdAt: now.toISOString(), checksum: await checksum(data), data };
  const json = JSON.stringify(payload, null, 2);
  if (new TextEncoder().encode(json).length > MAX_BACKUP_BYTES) throw new Error('This demo is too large for a backup (10 MB maximum).');
  return json;
}
export async function importDemoBackup(json: string): Promise<{ store: Store; createdAt: string }> {
  if (new TextEncoder().encode(json).length > MAX_BACKUP_BYTES) throw new Error('The backup is too large (10 MB maximum).');
  let value: unknown;
  try { value = JSON.parse(json); } catch { throw new Error('This is not a valid backup file.'); }
  const parsed = envelope.safeParse(value);
  if (!parsed.success) throw new Error('This backup format or version is not supported.');
  if (await checksum(parsed.data.data) !== parsed.data.checksum) throw new Error('The backup checksum does not match. No data was restored.');
  const data = storeSchema.safeParse(parsed.data.data);
  if (!data.success) throw new Error('The backup contains invalid or inconsistent demo data.');
  return { store: data.data as Store, createdAt: parsed.data.createdAt };
}
