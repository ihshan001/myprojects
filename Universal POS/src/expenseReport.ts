import type { Expense } from './expenses.ts';

/** Escape a spreadsheet cell, neutralizing formula-like text before CSV quoting. */
export function spreadsheetCell(value: string): string {
  const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
export type ExpenseReportRow = { id: string; date: string; description: string; category: string; amount: number; method: Expense['method']; note: string; kind: 'Expense' | 'Reversal' };
/** Both sides remain in their own reporting period; reversals are not cash receipts. */
export function expenseReportRows(expenses: Expense[]): ExpenseReportRow[] {
  return expenses.flatMap(e => [
    { id: e.id, date: e.date, description: e.description, category: e.category, amount: e.amount, method: e.method, note: e.note, kind: 'Expense' as const },
    ...(e.reversal ? [{ id: e.reversal.id, date: e.reversal.date, description: e.description, category: e.category, amount: -e.amount, method: e.method, note: e.reversal.reason, kind: 'Reversal' as const }] : []),
  ]);
}
export function expenseCsv(expenses: (Expense | ExpenseReportRow)[]): string {
  const header = ['Date', 'Description', 'Category', 'Amount (LKR)', 'Payment method', 'Note', 'Type'];
  const rows = expenses.map(e => [e.date, e.description, e.category, (e.amount / 100).toFixed(2), e.method, e.note, 'kind' in e ? e.kind : 'Expense']);
  // The amount is generated from a validated integer, not user text. Preserve negative numeric reversals.
  return '\ufeff' + [header.map(spreadsheetCell).join(','), ...rows.map(row => row.map((value, i) => i === 3 ? `"${value}"` : spreadsheetCell(value)).join(','))].join('\r\n') + '\r\n';
}
