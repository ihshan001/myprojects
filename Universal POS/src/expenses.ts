import { validExpenseAttachment } from './expenseAttachment.ts';
import { linkCashExpense, linkExpenseReversal } from './cashRegister.ts';
import { id, type PaymentMethod, type Store } from './domain.ts';

export const EXPENSE_LIMIT = 5000;
export const EXPENSE_MAX_CENTS = 100_000_000_000;
export const expenseMethods: readonly PaymentMethod[] = ['Cash', 'Card', 'Bank transfer', 'QR payment', 'Other'];
export type ExpenseDetails = { description: string; category: string; amount: number; date: string; method: PaymentMethod; note: string; attachment?: string };
export type ExpenseReversal = { id: string; reason: string; date: string; createdAt: string };
export type Expense = ExpenseDetails & { id: string; createdAt: string; updatedAt: string; reversal?: ExpenseReversal };

function field(value: unknown, max: number, required: boolean): value is string {
  return typeof value === 'string' && value === value.trim() && (!required || value.length > 0) && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value);
}
export function validExpenseDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
export function validExpenseDetails(value: unknown): value is ExpenseDetails {
  if (!value || typeof value !== 'object') return false;
  const e = value as Partial<ExpenseDetails>;
  return field(e.description, 120, true) && field(e.category, 60, true) && field(e.note, 500, false) && Number.isSafeInteger(e.amount) && e.amount! > 0 && e.amount! <= EXPENSE_MAX_CENTS && validExpenseDate(e.date) && expenseMethods.includes(e.method as PaymentMethod) && (e.attachment === undefined || validExpenseAttachment(e.attachment));
}
export function validExpense(value: unknown): value is Expense {
  if (!validExpenseDetails(value)) return false;
  const e = value as Expense;
  return (e.reversal === undefined || !!e.reversal && typeof e.reversal === 'object' && !Array.isArray(e.reversal) && Object.keys(e.reversal).every(k => ['id', 'reason', 'date', 'createdAt'].includes(k)) && field(e.reversal.id, 120, true) && field(e.reversal.reason, 120, true) && validExpenseDate(e.reversal.date) && e.reversal.date >= e.date && typeof e.reversal.createdAt === 'string' && Number.isFinite(Date.parse(e.reversal.createdAt))) && field(e.id, 120, true) && typeof e.createdAt === 'string' && typeof e.updatedAt === 'string' && Number.isFinite(Date.parse(e.createdAt)) && Number.isFinite(Date.parse(e.updatedAt));
}
function normalized(input: ExpenseDetails): ExpenseDetails {
  const result = { ...input, description: input.description.trim(), category: input.category.trim(), note: input.note.trim() };
  if (!validExpenseDetails(result)) throw new Error('Check the description, category, date, amount and payment method.');
  return result;
}
export function addExpense(store: Store, input: ExpenseDetails, now = new Date()): Store {
  const expenses = store.expenses ?? [];
  if (expenses.length >= EXPENSE_LIMIT) throw new Error('The demo supports up to 5,000 expenses.');
  const stamp = now.toISOString();
  const expense: Expense = { ...normalized(input), id: id(), createdAt: stamp, updatedAt: stamp };
  return linkCashExpense({ ...store, expenses: [expense, ...expenses] }, expense);
}
export function updateExpense(store: Store, expenseId: string, input: ExpenseDetails, now = new Date()): Store {
  const expenses = store.expenses ?? [];
  if (!expenses.some(e => e.id === expenseId)) throw new Error('This expense could not be found.');
  const fields = normalized(input); const updatedAt = now.toISOString();
  const existing = expenses.find(e => e.id === expenseId)!;
  if (existing.reversal) throw new Error('A reversed expense cannot be edited.');
  const linked = (store.cashSessions ?? []).some(s => s.entries.some(e => e.sourceExpenseId === expenseId));
  if (linked && (fields.amount !== existing.amount || fields.method !== existing.method)) throw new Error('This expense is linked to a register. Its amount and method cannot be changed. Reverse the expense with a reason and record a replacement if needed.');
  return { ...store, expenses: expenses.map(e => e.id === expenseId ? { ...e, ...fields, updatedAt } : e) };
}

/** Reverse a mistaken expense for reporting, preserving the original. This does not move or refund money. */
export function reverseExpense(store: Store, expenseId: string, date: string, reason: string, now = new Date()): Store {
  const expense = (store.expenses ?? []).find(e => e.id === expenseId);
  if (!expense || !validExpense(expense)) throw new Error('This expense could not be found or is invalid.');
  if (expense.reversal) throw new Error('This expense was already reversed.');
  const memo = reason.trim();
  if (!validExpenseDate(date) || date < expense.date || !field(memo, 120, true)) throw new Error('Enter a valid reversal date on or after the expense date and a reason.');
  const reversal: ExpenseReversal = { id: id(), reason: memo, date, createdAt: now.toISOString() };
  const next = { ...store, expenses: (store.expenses ?? []).map(e => e.id === expenseId ? { ...e, reversal } : e) };
  return linkExpenseReversal(next, expenseId, reversal);
}

/** A warning heuristic, not proof of duplication; reversed records and the edited record are excluded. */
export function possibleDuplicateExpenses(expenses: Expense[], input: Pick<ExpenseDetails, 'description' | 'amount' | 'date' | 'method'>, excludeId?: string): Expense[] {
  const description = input.description.trim().toLocaleLowerCase();
  if (!description || !validExpenseDate(input.date) || !Number.isSafeInteger(input.amount) || input.amount <= 0 || !expenseMethods.includes(input.method)) return [];
  return expenses.filter(e => e.id !== excludeId && !e.reversal && e.description.trim().toLocaleLowerCase() === description && e.amount === input.amount && e.date === input.date && e.method === input.method);
}
