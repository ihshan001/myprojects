import type { Expense, ExpenseReversal } from './expenses.ts';
import type { SupplierPayment, SupplierRefund } from './suppliers.ts';
import type { CreditPayment } from './credit.ts';
import { id, type Refund, type Sale, type Store } from './domain.ts';

export const MAX_SESSIONS = 1000;
export const MAX_ENTRIES = 1000;
export const MAX_CASH = 100_000_000_000;
export const cashTypes = ['Cash sale', 'Credit repayment', 'Cash refund', 'Cash expense', 'Supplier payment', 'Supplier refund', 'Cash addition', 'Cash withdrawal'] as const;
export type CashType = typeof cashTypes[number];
export type CashEntry = { id: string; type: CashType; amount: number; note: string; createdAt: string; sourceSaleId?: string; sourceCreditPaymentId?: string; sourceExpenseId?: string; sourceExpenseReversalId?: string; sourceSupplierPaymentId?: string; sourceRefundId?: string; sourceSupplierRefundId?: string; correctionSessionId?: string; correctionEntryId?: string };
export type CashSession = { id: string; openedAt: string; opening: number; entries: CashEntry[]; closedAt?: string; counted?: number };
const inflow = (type: CashType) => type === 'Cash sale' || type === 'Credit repayment' || type === 'Supplier refund' || type === 'Cash addition';
const money = (value: unknown, zero = false): value is number => Number.isSafeInteger(value) && (value as number) >= (zero ? 0 : 1) && (value as number) <= MAX_CASH;
const text = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max && v === v.trim() && !/[\u0000-\u001f\u007f]/.test(v);
const timestamp = (v: unknown) => typeof v === 'string' && v.length <= 80 && Number.isFinite(Date.parse(v));
const keys = (obj: object, allowed: string[]) => Object.keys(obj).every(key => allowed.includes(key));
export function expectedCash(session: CashSession): number {
  return session.entries.reduce((amount, entry) => amount + (inflow(entry.type) ? entry.amount : -entry.amount), session.opening);
}
export function validCashSession(value: unknown): value is CashSession {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const s = value as CashSession;
  if (!keys(s, ['id', 'openedAt', 'opening', 'entries', 'closedAt', 'counted']) || !text(s.id, 120) || !timestamp(s.openedAt) || !money(s.opening, true) || !Array.isArray(s.entries) || s.entries.length > MAX_ENTRIES) return false;
  if ((s.closedAt === undefined) !== (s.counted === undefined) || s.closedAt !== undefined && (!timestamp(s.closedAt) || !money(s.counted, true))) return false;
  if (!s.entries.every(e => e && typeof e === 'object' && !Array.isArray(e) && keys(e, ['id', 'type', 'amount', 'note', 'createdAt', 'sourceSaleId', 'sourceCreditPaymentId', 'sourceExpenseId', 'sourceExpenseReversalId', 'sourceSupplierPaymentId', 'sourceRefundId', 'sourceSupplierRefundId', 'correctionSessionId', 'correctionEntryId']) && (e.sourceSaleId === undefined || text(e.sourceSaleId, 120) && e.type === 'Cash sale') && (e.sourceCreditPaymentId === undefined || text(e.sourceCreditPaymentId, 120) && e.type === 'Credit repayment') && (e.sourceExpenseId === undefined || text(e.sourceExpenseId, 120) && e.type === 'Cash expense') && (e.sourceExpenseReversalId === undefined || text(e.sourceExpenseReversalId, 120) && e.type === 'Cash addition') && (e.sourceSupplierPaymentId === undefined || text(e.sourceSupplierPaymentId, 120) && e.type === 'Supplier payment') && (e.sourceRefundId === undefined || text(e.sourceRefundId, 120) && e.type === 'Cash refund') && (e.sourceSupplierRefundId === undefined || text(e.sourceSupplierRefundId, 120) && e.type === 'Supplier refund') && [e.sourceSaleId, e.sourceCreditPaymentId, e.sourceExpenseId, e.sourceExpenseReversalId, e.sourceSupplierPaymentId, e.sourceRefundId, e.sourceSupplierRefundId].filter(Boolean).length <= 1 && ((e.correctionSessionId === undefined && e.correctionEntryId === undefined) || (text(e.correctionSessionId, 120) && text(e.correctionEntryId, 120) && (e.type === 'Cash addition' || e.type === 'Cash withdrawal') && ![e.sourceSaleId, e.sourceCreditPaymentId, e.sourceExpenseId, e.sourceExpenseReversalId, e.sourceSupplierPaymentId, e.sourceRefundId, e.sourceSupplierRefundId].some(Boolean))) && text(e.id, 120) && cashTypes.includes(e.type) && money(e.amount) && text(e.note, 120) && timestamp(e.createdAt))) return false;
  if (new Set(s.entries.map(e => e.id)).size !== s.entries.length) return false;
  return Number.isSafeInteger(expectedCash(s)) && (s.counted === undefined || Number.isSafeInteger(s.counted - expectedCash(s)));
}
export function validCashSessions(value: unknown): value is CashSession[] {
  return Array.isArray(value) && value.length <= MAX_SESSIONS && value.every(validCashSession) && new Set(value.map(s => s.id)).size === value.length && value.filter(s => s.closedAt === undefined).length <= 1;
}
export function validCashLinks(store: Store): boolean {
  const entries = (store.cashSessions ?? []).flatMap(s => s.entries);
  const sales = new Map(store.sales.map(s => [s.id, s]));
  const allRepayments = store.creditPayments ?? [];
  if (!Array.isArray(allRepayments) || allRepayments.some(p => !p || typeof p !== 'object' || typeof p.id !== 'string')) return false;
  const repayments = new Map(allRepayments.map(p => [p.id, p]));
  const allExpenses = store.expenses ?? [];
  if (!Array.isArray(allExpenses) || allExpenses.some(e => !e || typeof e !== 'object' || typeof e.id !== 'string')) return false;
  const expenses = new Map(allExpenses.map(e => [e.id, e]));
  const reversals = new Map(allExpenses.filter(e => e.reversal).map(e => [e.reversal!.id, e]));
  if (reversals.size !== allExpenses.filter(e => e.reversal).length) return false;
  const purchases = store.purchases ?? [];
  if (!Array.isArray(purchases) || purchases.some(p => !p || !Array.isArray(p.payments))) return false;
  const allSupplierPayments = purchases.flatMap(p => p.payments);
  if (allSupplierPayments.some(p => !p || typeof p !== 'object' || typeof p.id !== 'string')) return false;
  const supplierPayments = new Map(allSupplierPayments.map(p => [p.id, p]));
  if (purchases.some(p => p.supplierRefunds !== undefined && !Array.isArray(p.supplierRefunds))) return false;
  const allSupplierRefunds = purchases.flatMap(p => p.supplierRefunds ?? []);
  if (allSupplierRefunds.some(p => !p || typeof p !== 'object' || typeof p.id !== 'string')) return false;
  const supplierRefunds = new Map(allSupplierRefunds.map(p => [p.id, p]));
  const saleLinks = entries.filter(e => e.sourceSaleId); const paymentLinks = entries.filter(e => e.sourceCreditPaymentId);
  const refundLinks = entries.filter(e => e.sourceRefundId); const supplierRefundLinks = entries.filter(e => e.sourceSupplierRefundId);
  const refunds = new Map((store.refunds ?? []).map(r => [r.id, r]));
  const expenseReversalLinks = entries.filter(e => e.sourceExpenseReversalId);
  const expenseLinks = entries.filter(e => e.sourceExpenseId); const supplierLinks = entries.filter(e => e.sourceSupplierPaymentId);
  if (new Set(expenseReversalLinks.map(e => e.sourceExpenseReversalId)).size !== expenseReversalLinks.length || new Set(saleLinks.map(e => e.sourceSaleId)).size !== saleLinks.length || new Set(paymentLinks.map(e => e.sourceCreditPaymentId)).size !== paymentLinks.length || new Set(expenseLinks.map(e => e.sourceExpenseId)).size !== expenseLinks.length || new Set(supplierLinks.map(e => e.sourceSupplierPaymentId)).size !== supplierLinks.length || new Set(refundLinks.map(e => e.sourceRefundId)).size !== refundLinks.length || new Set(supplierRefundLinks.map(e => e.sourceSupplierRefundId)).size !== supplierRefundLinks.length) return false;
  const corrections = (store.cashSessions ?? []).flatMap(session => session.entries.filter(entry => entry.correctionSessionId).map(entry => ({ session, entry })));
  const correctionKeys = corrections.map(({ entry }) => JSON.stringify([entry.correctionSessionId, entry.correctionEntryId]));
  if (new Set(correctionKeys).size !== correctionKeys.length) return false;
  if (!corrections.every(({ session, entry }) => {
    const target = (store.cashSessions ?? []).find(s => s.id === entry.correctionSessionId)?.entries.find(e => e.id === entry.correctionEntryId);
    return !!target && session.id === entry.correctionSessionId && entry.id !== entry.correctionEntryId && !target.correctionSessionId && ![target.sourceSaleId, target.sourceCreditPaymentId, target.sourceExpenseId, target.sourceExpenseReversalId, target.sourceSupplierPaymentId, target.sourceRefundId, target.sourceSupplierRefundId].some(Boolean) && entry.amount === target.amount && entry.type === (inflow(target.type) ? 'Cash withdrawal' : 'Cash addition');
  })) return false;
  if (!(store.cashSessions ?? []).every(session => session.entries.filter(e => e.sourceExpenseReversalId).every(entry => {
    const expense = reversals.get(entry.sourceExpenseReversalId!);
    return !!expense && expense.method === 'Cash' && expense.amount === entry.amount && session.entries.some(e => e.sourceExpenseId === expense.id);
  }))) return false;
  return saleLinks.every(entry => {
    const sale = sales.get(entry.sourceSaleId!); if (!sale) return false;
    if (sale.payments !== undefined && (!Array.isArray(sale.payments) || sale.payments.some(p => !p || typeof p !== 'object' || !Number.isSafeInteger(p.amount) || p.amount < 0))) return false;
    const cash = sale.payments ? sale.payments.filter(p => p.method === 'Cash').reduce((sum, p) => sum + p.amount, 0) : sale.payment === 'Cash' ? sale.total : 0;
    return Number.isSafeInteger(cash) && cash === entry.amount && cash > 0;
  }) && paymentLinks.every(entry => { const payment = repayments.get(entry.sourceCreditPaymentId!); return !!payment && payment.method === 'Cash' && payment.amount === entry.amount; }) && expenseLinks.every(entry => { const expense = expenses.get(entry.sourceExpenseId!); return !!expense && expense.method === 'Cash' && expense.amount === entry.amount; }) && supplierLinks.every(entry => { const payment = supplierPayments.get(entry.sourceSupplierPaymentId!); return !!payment && payment.method === 'Cash' && payment.amount === entry.amount; }) && refundLinks.every(entry => { const refund = refunds.get(entry.sourceRefundId!); return !!refund && refund.cashAmount === entry.amount; }) && supplierRefundLinks.every(entry => { const refund = supplierRefunds.get(entry.sourceSupplierRefundId!); return !!refund && refund.method === 'Cash' && refund.amount === entry.amount; });
}
export function linkSupplierRefund(store: Store, refund: SupplierRefund): Store {
  const session = (store.cashSessions ?? []).find(s => !s.closedAt);
  if (!session || refund.method !== 'Cash') return store;
  if (!validCashSessions(store.cashSessions) || !validCashLinks(store)) throw new Error('Invalid cash-register data.');
  if (session.entries.length >= MAX_ENTRIES || !money(refund.amount)) throw new Error('This register cannot accept another supplier refund. Close it or resolve its limits.');
  const entry: CashEntry = { id: id(), type: 'Supplier refund', amount: refund.amount, note: 'Recorded demo supplier refund', createdAt: refund.createdAt, sourceSupplierRefundId: refund.id };
  return { ...store, cashSessions: store.cashSessions!.map(s => s.id === session.id ? { ...s, entries: [...s.entries, entry] } : s) };
}
export function linkCashRefund(store: Store, refund: Refund): Store {
  const session = (store.cashSessions ?? []).find(s => !s.closedAt);
  if (!session || !refund.cashAmount) return store;
  if (!validCashSessions(store.cashSessions) || !validCashLinks(store)) throw new Error('Invalid cash-register data.');
  if (session.entries.length >= MAX_ENTRIES || !money(refund.cashAmount)) throw new Error('This register cannot accept another refund. Close it or resolve its limits.');
  const entry: CashEntry = { id: id(), type: 'Cash refund', amount: refund.cashAmount, note: 'Recorded demo cash refund', createdAt: refund.createdAt, sourceRefundId: refund.id };
  return { ...store, cashSessions: store.cashSessions!.map(s => s.id === session.id ? { ...s, entries: [...s.entries, entry] } : s) };
}
/** Correct a mistaken cash entry only in its still-open original session. No money is returned. */
export function linkExpenseReversal(store: Store, expenseId: string, reversal: ExpenseReversal): Store {
  const session = (store.cashSessions ?? []).find(s => !s.closedAt);
  const original = session?.entries.find(e => e.sourceExpenseId === expenseId);
  if (!session || !original) return store;
  if (!validCashSessions(store.cashSessions) || !validCashLinks(store)) throw new Error('Invalid cash-register data.');
  if (session.entries.length >= MAX_ENTRIES) throw new Error('This register cannot accept another correction.');
  const entry: CashEntry = { id: id(), type: 'Cash addition', amount: original.amount, note: 'Expense record reversed', createdAt: reversal.createdAt, sourceExpenseReversalId: reversal.id };
  return { ...store, cashSessions: store.cashSessions!.map(s => s.id === session.id ? { ...s, entries: [...s.entries, entry] } : s) };
}
export function linkCashExpense(store: Store, expense: Expense): Store {
  const session = (store.cashSessions ?? []).find(s => !s.closedAt);
  if (!session || expense.method !== 'Cash') return store;
  if (!validCashSessions(store.cashSessions) || !validCashLinks(store)) throw new Error('Invalid cash-register data.');
  if (session.entries.length >= MAX_ENTRIES || !money(expense.amount)) throw new Error('This register cannot accept another expense. Close it or resolve its limits.');
  const entry: CashEntry = { id: id(), type: 'Cash expense', amount: expense.amount, note: 'Recorded demo expense', createdAt: expense.createdAt, sourceExpenseId: expense.id };
  return { ...store, cashSessions: store.cashSessions!.map(s => s.id === session.id ? { ...s, entries: [...s.entries, entry] } : s) };
}
export function linkSupplierPayment(store: Store, payment: SupplierPayment): Store {
  const session = (store.cashSessions ?? []).find(s => !s.closedAt);
  if (!session || payment.method !== 'Cash') return store;
  if (!validCashSessions(store.cashSessions) || !validCashLinks(store)) throw new Error('Invalid cash-register data.');
  if (session.entries.length >= MAX_ENTRIES || !money(payment.amount)) throw new Error('This register cannot accept another supplier payment. Close it or resolve its limits.');
  const entry: CashEntry = { id: id(), type: 'Supplier payment', amount: payment.amount, note: 'Recorded demo supplier payment', createdAt: payment.createdAt, sourceSupplierPaymentId: payment.id };
  return { ...store, cashSessions: store.cashSessions!.map(s => s.id === session.id ? { ...s, entries: [...s.entries, entry] } : s) };
}
export function linkCreditPayment(store: Store, payment: CreditPayment): Store {
  const session = (store.cashSessions ?? []).find(s => !s.closedAt);
  if (!session || payment.method !== 'Cash') return store;
  if (!validCashSessions(store.cashSessions) || !validCashLinks(store)) throw new Error('Invalid cash-register data.');
  if (session.entries.length >= MAX_ENTRIES || !money(payment.amount)) throw new Error('This register cannot accept another repayment. Close it or resolve its limits before continuing.');
  const entry: CashEntry = { id: id(), type: 'Credit repayment', amount: payment.amount, note: 'Recorded demo credit payment', createdAt: payment.createdAt, sourceCreditPaymentId: payment.id };
  return { ...store, cashSessions: store.cashSessions!.map(s => s.id === session.id ? { ...s, entries: [...s.entries, entry] } : s) };
}
/** Add the net cash portion of a new demo sale to the open register in the same snapshot. */
export function linkCashSale(store: Store, sale: Sale): Store {
  const session = (store.cashSessions ?? []).find(s => !s.closedAt);
  const cash = sale.payments?.find(p => p.method === 'Cash')?.amount ?? 0;
  if (!session || !cash) return store;
  if (!validCashSessions(store.cashSessions) || !validCashLinks(store)) throw new Error('Invalid cash-register data.');
  if (session.entries.length >= MAX_ENTRIES || !money(cash)) throw new Error('This register cannot accept another cash sale. Close it or resolve its limits before continuing.');
  const entry: CashEntry = { id: id(), type: 'Cash sale', amount: cash, note: 'Recorded demo sale', createdAt: sale.createdAt, sourceSaleId: sale.id };
  return { ...store, cashSessions: store.cashSessions!.map(s => s.id === session.id ? { ...s, entries: [...s.entries, entry] } : s) };
}
export function openCashSession(store: Store, opening: number, now = new Date()): Store {
  const sessions = store.cashSessions ?? [];
  if (!validCashSessions(sessions)) throw new Error('Invalid cash-register data.');
  if (sessions.some(s => !s.closedAt)) throw new Error('Close the current register before opening another.');
  if (sessions.length >= MAX_SESSIONS) throw new Error('The demo supports up to 1,000 register sessions.');
  if (!money(opening, true)) throw new Error('Enter a valid opening cash amount.');
  return { ...store, cashSessions: [{ id: id(), openedAt: now.toISOString(), opening, entries: [] }, ...sessions] };
}
/** Append an exact reversal of one manual entry within its open session; never edit closed history. */
export function reverseManualCashEntry(store: Store, originalSessionId: string, originalEntryId: string, note: string, now = new Date()): Store {
  if (!validCashSessions(store.cashSessions ?? []) || !validCashLinks(store)) throw new Error('Invalid cash-register data.');
  const sessions = store.cashSessions ?? []; const open = sessions.find(s => !s.closedAt);
  if (!open) throw new Error('Open a register to record a correction.');
  const original = sessions.find(s => s.id === originalSessionId)?.entries.find(e => e.id === originalEntryId);
  if (originalSessionId !== open.id) throw new Error('Only movements in the open register can be reversed; closed registers remain unchanged.');
  if (!original || original.correctionSessionId || [original.sourceSaleId, original.sourceCreditPaymentId, original.sourceExpenseId, original.sourceExpenseReversalId, original.sourceSupplierPaymentId, original.sourceRefundId, original.sourceSupplierRefundId].some(Boolean)) throw new Error('Only an unlinked manual movement can be corrected here.');
  if (sessions.some(s => s.entries.some(e => e.correctionSessionId === originalSessionId && e.correctionEntryId === originalEntryId))) throw new Error('This movement has already been reversed.');
  const memo = note.trim();
  if (!text(memo, 120)) throw new Error('Enter a correction reason.');
  if (open.entries.length >= MAX_ENTRIES) throw new Error('This demo register has reached its entry limit.');
  const entry: CashEntry = { id: id(), type: inflow(original.type) ? 'Cash withdrawal' : 'Cash addition', amount: original.amount, note: memo, createdAt: now.toISOString(), correctionSessionId: originalSessionId, correctionEntryId: originalEntryId };
  return { ...store, cashSessions: sessions.map(s => s.id === open.id ? { ...s, entries: [...s.entries, entry] } : s) };
}
export function addCashEntry(store: Store, sessionId: string, type: CashType, amount: number, note: string, now = new Date()): Store {
  const sessions = store.cashSessions ?? [];
  if (!validCashSessions(sessions)) throw new Error('Invalid cash-register data.');
  const session = sessions.find(s => s.id === sessionId);
  if (!session || session.closedAt) throw new Error('An open register is required.');
  if (session.entries.length >= MAX_ENTRIES) throw new Error('This demo register has reached its entry limit.');
  const cleaned = typeof note === 'string' ? note.trim() : '';
  if (!cashTypes.includes(type) || !money(amount) || !text(cleaned, 120)) throw new Error('Enter a valid type, positive amount and short note.');
  const entry: CashEntry = { id: id(), type, amount, note: cleaned, createdAt: now.toISOString() };
  return { ...store, cashSessions: sessions.map(s => s.id === sessionId ? { ...s, entries: [...s.entries, entry] } : s) };
}
export function closeCashSession(store: Store, sessionId: string, counted: number, now = new Date()): Store {
  const sessions = store.cashSessions ?? [];
  if (!validCashSessions(sessions)) throw new Error('Invalid cash-register data.');
  const session = sessions.find(s => s.id === sessionId);
  if (!session || session.closedAt) throw new Error('An open register is required.');
  if (!money(counted, true)) throw new Error('Enter a valid counted cash amount.');
  const closedAt = now.toISOString();
  return { ...store, cashSessions: sessions.map(s => s.id === sessionId ? { ...s, counted, closedAt } : s) };
}
