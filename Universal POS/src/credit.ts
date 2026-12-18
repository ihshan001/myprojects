import { linkCreditPayment } from './cashRegister.ts';
import { id, type PaymentMethod, type Sale, type Store } from './domain.ts';
import { expenseMethods, validExpenseDate } from './expenses.ts';

export type CreditPayment = { id: string; saleId: string; amount: number; method: PaymentMethod; note: string; createdAt: string };
const validText = (v: unknown, max: number, required = true): v is string => typeof v === 'string' && v === v.trim() && v.length <= max && (!required || v.length > 0) && !/[\u0000-\u001f\u007f]/.test(v);
const keys = (obj: object, allowed: string[]) => Object.keys(obj).every(k => allowed.includes(k));
export function creditBalance(store: Store, sale: Sale): number {
  if (!sale.creditDueDate) return 0;
  const paidAtSale = (sale.payments ?? []).reduce((sum, p) => sum + p.amount, 0);
  const reductions = (store.refunds ?? []).filter(r => r.saleId === sale.id).reduce((sum, r) => sum + (r.creditApplied ?? 0), 0);
  return sale.total - paidAtSale - (store.creditPayments ?? []).filter(p => p.saleId === sale.id).reduce((sum, p) => sum + p.amount, 0) - reductions;
}
export function validCreditData(store: Store): boolean {
  const payments = store.creditPayments ?? [];
  if (!Array.isArray(payments) || payments.length > 100000) return false;
  const ids = new Set<string>(); const totals = new Map<string, number>();
  const salesById = new Map(store.sales.map(s => [s.id, s])); const customerIds = new Set((store.customers ?? []).map(c => c.id));
  for (const payment of payments) {
    if (!payment || typeof payment !== 'object' || Array.isArray(payment) || !keys(payment, ['id', 'saleId', 'amount', 'method', 'note', 'createdAt']) || !validText(payment.id, 120) || ids.has(payment.id) || !validText(payment.saleId, 120) || !Number.isSafeInteger(payment.amount) || payment.amount <= 0 || !expenseMethods.includes(payment.method) || !validText(payment.note, 120, false) || typeof payment.createdAt !== 'string' || payment.createdAt.length > 80 || !Number.isFinite(Date.parse(payment.createdAt))) return false;
    ids.add(payment.id); const sale = salesById.get(payment.saleId);
    if (!sale || !sale.creditDueDate || !sale.customerId) return false;
    const amount = (totals.get(sale.id) ?? 0) + payment.amount;
    if (!Number.isSafeInteger(amount)) return false;
    totals.set(sale.id, amount);
  }
  const reductions = new Map<string, number>(); const returnValues = new Map<string, number>();
  for (const refund of store.refunds ?? []) {
    const sale = salesById.get(refund.saleId);
    if (!sale || !Number.isSafeInteger(refund.amount) || refund.amount < 0 || !Number.isSafeInteger(refund.creditApplied ?? 0) || (refund.creditApplied ?? 0) < 0 || (refund.creditApplied ?? 0) > refund.amount || !Number.isSafeInteger(refund.cashAmount ?? 0) || (refund.cashAmount ?? 0) < 0 || (refund.cashAmount ?? 0) > refund.amount - (refund.creditApplied ?? 0) || (!sale.creditDueDate && (refund.creditApplied ?? 0) !== 0)) return false;
    const total = (reductions.get(sale.id) ?? 0) + (refund.creditApplied ?? 0);
    if (!Number.isSafeInteger(total)) return false; reductions.set(sale.id, total);
    const value = (returnValues.get(sale.id) ?? 0) + refund.amount;
    if (!Number.isSafeInteger(value) || value > sale.total) return false; returnValues.set(sale.id, value);
  }
  for (const sale of store.sales) {
    if (sale.creditDueDate === undefined) continue;
    if (!validExpenseDate(sale.creditDueDate) || !sale.customerId || !customerIds.has(sale.customerId) || !sale.customerName || !Array.isArray(sale.payments) || sale.payments.some(p => !p || typeof p !== 'object' || !Number.isSafeInteger(p.amount) || p.amount < 0 || !expenseMethods.includes(p.method))) return false;
    const initial = sale.payments.reduce((sum, p) => sum + p.amount, 0);
    const repaid = totals.get(sale.id) ?? 0; const reduced = reductions.get(sale.id) ?? 0;
    if (!Number.isSafeInteger(initial) || initial >= sale.total || initial < 0 || repaid + reduced > sale.total - initial || reduced !== Math.min(returnValues.get(sale.id) ?? 0, sale.total - initial - repaid)) return false;

  }
  return true;
}
export function recordCreditPayment(store: Store, saleId: string, amount: number, method: PaymentMethod, note: string, now = new Date()): Store {
  if (!validCreditData(store)) throw new Error('Invalid credit records.');
  const sale = store.sales.find(s => s.id === saleId);
  if (!sale?.creditDueDate || !sale.customerId) throw new Error('This credit sale could not be found.');
  const memo = note.trim();
  if ((store.creditPayments ?? []).length >= 100000 || !Number.isSafeInteger(amount) || amount <= 0 || amount > creditBalance(store, sale) || !expenseMethods.includes(method) || !validText(memo, 120, false)) throw new Error('Check the repayment amount, method and note.');
  const payment: CreditPayment = { id: id(), saleId, amount, method, note: memo, createdAt: now.toISOString() };
  return linkCreditPayment({ ...store, creditPayments: [...(store.creditPayments ?? []), payment] }, payment);
}
