import { creditBalance } from './credit.ts';
import { spreadsheetCell } from './expenseReport.ts';
import type { Store } from './domain.ts';

/** A snapshot, not a bank statement. Return values and cash portions are descriptive, not extra payments. */
export function creditStatementCsv(store: Store, customerId: string): string {
  const rows: string[][] = [['Customer', 'Sale ID', 'Due date', 'Event', 'Recorded at', 'Method', 'Amount (LKR)', 'Credit reduction (LKR)', 'Cash return recorded (LKR)', 'Current outstanding (LKR)', 'Note']];
  const name = store.customers?.find(c => c.id === customerId)?.name ?? '';
  const money = (n: number) => (n / 100).toFixed(2);
  for (const sale of store.sales.filter(s => s.customerId === customerId && s.creditDueDate)) {
    const prefix = [name, sale.id, sale.creditDueDate!];
    rows.push([...prefix, 'Sale', sale.createdAt, '', money(sale.total), '', '', money(creditBalance(store, sale)), 'Current outstanding is a snapshot']);
    for (const payment of sale.payments ?? []) rows.push([...prefix, 'Initial payment', sale.createdAt, payment.method, money(payment.amount), '', '', '', 'Recorded only']);
    for (const payment of (store.creditPayments ?? []).filter(p => p.saleId === sale.id)) rows.push([...prefix, 'Repayment', payment.createdAt, payment.method, money(payment.amount), '', '', '', payment.note]);
    for (const refund of (store.refunds ?? []).filter(r => r.saleId === sale.id)) rows.push([...prefix, 'Return value', refund.createdAt, '', money(refund.amount), money(refund.creditApplied ?? 0), refund.cashAmount === undefined ? 'Unspecified' : money(refund.cashAmount), '', refund.note]);
  }
  return '\ufeff' + rows.map(row => row.map(spreadsheetCell).join(',')).join('\r\n') + '\r\n';
}
