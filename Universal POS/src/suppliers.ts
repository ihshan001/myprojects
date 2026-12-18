import { linkSupplierPayment, linkSupplierRefund } from './cashRegister.ts';
import { id, resolveLine, type PaymentMethod, type Store } from './domain.ts';
import { expenseMethods } from './expenses.ts';

export type SupplierChange = { id: string; name: string; phone: string; note: string; changedAt: string };
export type Supplier = { history?: SupplierChange[]; id: string; name: string; phone: string; note: string; createdAt: string };
export type PurchaseLineInput = { productId: string; variantId?: string; quantity: number; unitCost: number };
export type PurchaseLine = PurchaseLineInput & { name: string };
export type SupplierPayment = { id: string; amount: number; method: PaymentMethod; createdAt: string; note: string };
export type SupplierRefund = SupplierPayment;
export type PurchaseCancellation = { reason: string; createdAt: string };
export type Purchase = { cancellation?: PurchaseCancellation; supplierRefunds?: SupplierRefund[]; id: string; supplierId: string; supplierName: string; invoice: string; createdAt: string; items: PurchaseLine[]; total: number; payments: SupplierPayment[] };
const limit = 1000;
const maximum = 100_000_000_000;
const clean = (v: unknown, max: number, required = true): v is string => typeof v === 'string' && v === v.trim() && v.length <= max && (!required || v.length > 0) && !/[\u0000-\u001f\u007f]/.test(v);
const date = (v: unknown) => typeof v === 'string' && v.length <= 80 && Number.isFinite(Date.parse(v));
const money = (v: unknown, zero = false) => Number.isSafeInteger(v) && (v as number) >= (zero ? 0 : 1) && (v as number) <= maximum;
const keys = (obj: object, allowed: string[]) => Object.keys(obj).every(k => allowed.includes(k));
export function purchaseBalance(purchase: Purchase) { return purchase.cancellation ? 0 : purchase.total - purchase.payments.reduce((sum, p) => sum + p.amount, 0); }
export function supplierRefundDue(purchase: Purchase) { return purchase.cancellation ? purchase.payments.reduce((sum, p) => sum + p.amount, 0) - (purchase.supplierRefunds ?? []).reduce((sum, p) => sum + p.amount, 0) : 0; }
export function validSupplierData(store: Store): boolean {
  const suppliers = store.suppliers ?? []; const purchases = store.purchases ?? [];
  if (!Array.isArray(suppliers) || !Array.isArray(purchases) || suppliers.length > limit || purchases.length > limit) return false;
  if (!suppliers.every(s => !!s && typeof s === 'object' && !Array.isArray(s) && keys(s, ['id', 'name', 'phone', 'note', 'createdAt', 'history']) && clean(s.id, 120) && clean(s.name, 100) && clean(s.phone, 40, false) && clean(s.note, 500, false) && date(s.createdAt) && (s.history === undefined || Array.isArray(s.history) && s.history.length <= 100 && s.history.every(h => !!h && typeof h === 'object' && !Array.isArray(h) && keys(h, ['id', 'name', 'phone', 'note', 'changedAt']) && clean(h.id, 120) && clean(h.name, 100) && clean(h.phone, 40, false) && clean(h.note, 500, false) && date(h.changedAt)) && new Set(s.history.map(h => h.id)).size === s.history.length))) return false;
  if (new Set(suppliers.map(s => s.id)).size !== suppliers.length) return false;
  const supplierIds = new Set(suppliers.map(s => s.id));
  const products = new Map(store.products.map(p => [p.id, p]));
  const movementsByPurchase = new Map<string, typeof store.movements>();
  for (const movement of store.movements) if (movement.purchaseId) { const group = movementsByPurchase.get(movement.purchaseId) ?? []; group.push(movement); movementsByPurchase.set(movement.purchaseId, group); }
  const purchaseIds = new Set<string>(); const paymentIds = new Set<string>(); const invoiceKeys = new Set<string>();
  for (const p of purchases) {
    if (!p || typeof p !== 'object' || Array.isArray(p) || !keys(p, ['id', 'supplierId', 'supplierName', 'invoice', 'createdAt', 'items', 'total', 'payments', 'cancellation', 'supplierRefunds']) || !clean(p.id, 120) || purchaseIds.has(p.id) || !supplierIds.has(p.supplierId) || !clean(p.supplierName, 100) || !clean(p.invoice, 100) || !date(p.createdAt) || !Array.isArray(p.items) || !p.items.length || p.items.length > 100 || !Array.isArray(p.payments) || p.payments.length > 100 || !money(p.total)) return false;
    if (p.cancellation !== undefined && (!p.cancellation || typeof p.cancellation !== 'object' || Array.isArray(p.cancellation) || !keys(p.cancellation, ['reason', 'createdAt']) || !clean(p.cancellation.reason, 120) || !date(p.cancellation.createdAt))) return false;
    const invoiceKey = JSON.stringify([p.supplierId, p.invoice.toLocaleLowerCase()]);
    if (!p.cancellation && invoiceKeys.has(invoiceKey)) return false; if (!p.cancellation) invoiceKeys.add(invoiceKey);
    purchaseIds.add(p.id); const lineIds = new Set<string>(); let total = 0;
    for (const line of p.items) {
      if (!line || typeof line !== 'object' || Array.isArray(line) || !keys(line, ['productId', 'variantId', 'name', 'quantity', 'unitCost']) || !clean(line.productId, 120) || line.variantId !== undefined && !clean(line.variantId, 120) || !clean(line.name, 1000) || !Number.isSafeInteger(line.quantity) || line.quantity <= 0 || line.quantity > 1_000_000 || !money(line.unitCost)) return false;
      const product = products.get(line.productId);
      if (!product || (product.variants === undefined ? line.variantId !== undefined : !line.variantId || !product.variants.some(v => v.id === line.variantId))) return false;
      const key = JSON.stringify([line.productId, line.variantId ?? null]);
      if (lineIds.has(key)) return false; lineIds.add(key);
      total += line.quantity * line.unitCost;
      if (!Number.isSafeInteger(total) || total > maximum) return false;
    }
    if (total !== p.total) return false;
    let paid = 0;
    for (const payment of p.payments) {
      if (!payment || typeof payment !== 'object' || Array.isArray(payment) || !keys(payment, ['id', 'amount', 'method', 'createdAt', 'note']) || !clean(payment.id, 120) || paymentIds.has(payment.id) || !money(payment.amount) || !expenseMethods.includes(payment.method) || !date(payment.createdAt) || !clean(payment.note, 120, false)) return false;
      paymentIds.add(payment.id); paid += payment.amount; if (!Number.isSafeInteger(paid) || paid > p.total) return false;
    }
    const supplierRefunds = p.supplierRefunds ?? [];
    if (!Array.isArray(supplierRefunds) || supplierRefunds.length > 100 || (!p.cancellation && supplierRefunds.length)) return false;
    let returned = 0;
    for (const payment of supplierRefunds) {
      if (!payment || typeof payment !== 'object' || Array.isArray(payment) || !keys(payment, ['id', 'amount', 'method', 'createdAt', 'note']) || !clean(payment.id, 120) || paymentIds.has(payment.id) || !money(payment.amount) || !expenseMethods.includes(payment.method) || !date(payment.createdAt) || !clean(payment.note, 120, false)) return false;
      paymentIds.add(payment.id); returned += payment.amount; if (!Number.isSafeInteger(returned) || returned > paid) return false;
    }
    const movements = movementsByPurchase.get(p.id) ?? [];
    if (movements.length !== p.items.length * (p.cancellation ? 2 : 1)) return false;
    for (const line of p.items) {
      if (!movements.some(m => m.reason === 'purchase' && m.productId === line.productId && m.variantId === line.variantId && m.quantity === line.quantity)) return false;
      if (p.cancellation && !movements.some(m => m.reason === 'purchase_cancel' && m.productId === line.productId && m.variantId === line.variantId && m.quantity === -line.quantity)) return false;
    }
  }
  return !store.movements.some(m => (m.reason === 'purchase' || m.reason === 'purchase_cancel' || m.purchaseId) && ((m.reason !== 'purchase' && m.reason !== 'purchase_cancel') || !m.purchaseId || !purchaseIds.has(m.purchaseId)));
}
export function addSupplier(store: Store, name: string, phone: string, note: string, now = new Date()): Store {
  if (!validSupplierData(store)) throw new Error('Invalid supplier data.');
  const suppliers = store.suppliers ?? [];
  if (suppliers.length >= limit) throw new Error('The demo supports up to 1,000 suppliers.');
  const n = name.trim(), p = phone.trim(), memo = note.trim();
  if (!clean(n, 100) || !clean(p, 40, false) || !clean(memo, 500, false)) throw new Error('Check supplier name, phone and note.');
  return { ...store, suppliers: [{ id: id(), name: n, phone: p, note: memo, createdAt: now.toISOString() }, ...suppliers] };
}
/** Update the supplier profile only. Purchase records retain the name captured on the invoice. */
export function updateSupplier(store: Store, supplierId: string, name: string, phone: string, note: string, now = new Date()): Store {
  if (!validSupplierData(store)) throw new Error('Invalid supplier data.');
  if (!(store.suppliers ?? []).some(s => s.id === supplierId)) throw new Error('This supplier could not be found.');
  const n = name.trim(), p = phone.trim(), memo = note.trim();
  if (!clean(n, 100) || !clean(p, 40, false) || !clean(memo, 500, false)) throw new Error('Check supplier name, phone and note.');
  const current = (store.suppliers ?? []).find(s => s.id === supplierId)!;
  if (current.name === n && current.phone === p && current.note === memo) return store;
  if ((current.history ?? []).length >= 100) throw new Error('This supplier has reached the demo change-history limit.');
  const change: SupplierChange = { id: id(), name: current.name, phone: current.phone, note: current.note, changedAt: now.toISOString() };
  return { ...store, suppliers: (store.suppliers ?? []).map(s => s.id === supplierId ? { ...s, name: n, phone: p, note: memo, history: [...(s.history ?? []), change] } : s) };
}
export function addPurchase(store: Store, supplierId: string, invoice: string, inputs: PurchaseLineInput[], now = new Date()): Store {
  if (!validSupplierData(store)) throw new Error('Invalid supplier data.');
  const supplier = (store.suppliers ?? []).find(s => s.id === supplierId);
  if (!supplier) throw new Error('Choose a supplier.');
  const number = invoice.trim();
  if (!clean(number, 100) || !inputs.length || inputs.length > 100 || (store.purchases ?? []).length >= limit) throw new Error('Enter an invoice and one or more items.');
  if ((store.purchases ?? []).some(p => !p.cancellation && p.supplierId === supplierId && p.invoice.toLocaleLowerCase() === number.toLocaleLowerCase())) throw new Error('This supplier invoice is already recorded.');
  const items: PurchaseLine[] = []; const seen = new Set<string>(); let total = 0; const purchaseId = id();
  let next = store;
  for (const input of inputs) {
    const key = JSON.stringify([input.productId, input.variantId ?? null]);
    if (seen.has(key) || !Number.isSafeInteger(input.quantity) || input.quantity <= 0 || input.quantity > 1_000_000 || !money(input.unitCost)) throw new Error('Check item quantities and costs; each item can appear once.');
    seen.add(key); total += input.quantity * input.unitCost;
    if (!Number.isSafeInteger(total) || total > maximum) throw new Error('Purchase total is too large.');
    const selected = resolveLine(next, input);
    const p = selected.product;
    if (!Number.isSafeInteger(selected.stock + input.quantity) || !Number.isSafeInteger(p.stock + input.quantity)) throw new Error('Stock quantity is too large.');
    items.push({ ...input, name: selected.name });
    const variants = p.variants?.map(v => v.id === input.variantId ? { ...v, stock: v.stock + input.quantity } : v);
    next = { ...next, products: next.products.map(v => v.id === p.id ? { ...p, stock: p.stock + input.quantity, ...(variants ? { variants } : {}) } : v), movements: [...next.movements, { id: id(), productId: p.id, ...(input.variantId ? { variantId: input.variantId, variantName: selected.variant?.name } : {}), quantity: input.quantity, reason: 'purchase', purchaseId, createdAt: now.toISOString() }] };
  }
  const purchase: Purchase = { id: purchaseId, supplierId, supplierName: supplier.name, invoice: number, createdAt: now.toISOString(), items, total, payments: [] };
  return { ...next, purchases: [purchase, ...(store.purchases ?? [])] };
}
export function paySupplier(store: Store, purchaseId: string, amount: number, method: PaymentMethod, note: string, now = new Date()): Store {
  if (!validSupplierData(store)) throw new Error('Invalid supplier data.');
  const purchase = (store.purchases ?? []).find(p => p.id === purchaseId);
  if (!purchase || purchase.cancellation) throw new Error('This active purchase could not be found.');
  const memo = note.trim();
  if (!money(amount) || amount > purchaseBalance(purchase) || !expenseMethods.includes(method) || !clean(memo, 120, false) || purchase.payments.length >= 100) throw new Error('Check the payment amount, method and note.');
  const payment: SupplierPayment = { id: id(), amount, method, note: memo, createdAt: now.toISOString() };
  return linkSupplierPayment({ ...store, purchases: (store.purchases ?? []).map(p => p.id === purchaseId ? { ...p, payments: [...p.payments, payment] } : p) }, payment);
}

/** Cancel a complete invoice with reversing stock movements; paid amounts remain owed back by the supplier. */
export function cancelPurchase(store: Store, purchaseId: string, reason: string, now = new Date()): Store {
  if (!validSupplierData(store)) throw new Error('Invalid supplier data.');
  const purchase = (store.purchases ?? []).find(p => p.id === purchaseId);
  const memo = reason.trim();
  if (!purchase || purchase.cancellation) throw new Error('This active purchase could not be found.');
  if (!clean(memo, 120)) throw new Error('Enter a cancellation reason.');
  let next = store;
  for (const line of purchase.items) {
    const selected = resolveLine(next, line); const product = selected.product;
    if (selected.stock < line.quantity || product.stock < line.quantity) throw new Error('Insufficient stock to reverse this purchase. Resolve stock before cancelling.');
    const variants = product.variants?.map(v => v.id === line.variantId ? { ...v, stock: v.stock - line.quantity } : v);
    next = { ...next, products: next.products.map(p => p.id === product.id ? { ...p, stock: p.stock - line.quantity, ...(variants ? { variants } : {}) } : p), movements: [...next.movements, { id: id(), productId: product.id, ...(line.variantId ? { variantId: line.variantId, variantName: selected.variant?.name } : {}), quantity: -line.quantity, reason: 'purchase_cancel', purchaseId, note: memo, createdAt: now.toISOString() }] };
  }
  return { ...next, purchases: (next.purchases ?? []).map(p => p.id === purchaseId ? { ...p, cancellation: { reason: memo, createdAt: now.toISOString() } } : p) };
}
export function recordSupplierRefund(store: Store, purchaseId: string, amount: number, method: PaymentMethod, note: string, now = new Date()): Store {
  if (!validSupplierData(store)) throw new Error('Invalid supplier data.');
  const purchase = (store.purchases ?? []).find(p => p.id === purchaseId);
  const memo = note.trim();
  if (!purchase?.cancellation || !money(amount) || amount > supplierRefundDue(purchase) || !expenseMethods.includes(method) || !clean(memo, 120, false) || (purchase.supplierRefunds ?? []).length >= 100) throw new Error('Check the supplier refund amount, method and note.');
  const refund: SupplierRefund = { id: id(), amount, method, note: memo, createdAt: now.toISOString() };
  const next = { ...store, purchases: (store.purchases ?? []).map(p => p.id === purchaseId ? { ...p, supplierRefunds: [...(p.supplierRefunds ?? []), refund] } : p) };
  return linkSupplierRefund(next, refund);
}
