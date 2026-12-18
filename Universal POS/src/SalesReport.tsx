import { useState } from 'react';
import { expenseCsv, expenseReportRows } from './expenseReport';
import type { CreditPayment } from './credit';
import type { Expense } from './expenses';
import { formatMoney, type PaymentMethod, type Sale, type Refund } from './domain';
const localDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const methods: PaymentMethod[] = ['Cash', 'Card', 'Bank transfer', 'QR payment', 'Other'];
export function SalesReport({ sales, refunds, expenses = [], creditPayments = [] }: { sales: Sale[]; refunds: Refund[]; expenses?: Expense[]; creditPayments?: CreditPayment[] }) {
  const now = new Date();
  const [from, setFrom] = useState(() => { const day = new Date(); day.setDate(day.getDate() - 29); return localDate(day); });
  const [to, setTo] = useState(() => localDate(now));
  const filtered = sales.filter(s => { const date = localDate(new Date(s.createdAt)); return date >= from && date <= to; });
  const salesTotal = filtered.reduce((sum, s) => sum + s.total, 0);
  const returned = refunds.filter(r => { const date = localDate(new Date(r.createdAt)); return date >= from && date <= to; }).reduce((sum, r) => sum + r.amount, 0);
  const total = salesTotal - returned;
  const periodExpenseRows = expenseReportRows(expenses).filter(e => e.date >= from && e.date <= to);
  const periodExpenses = periodExpenseRows.reduce((sum, e) => sum + e.amount, 0);
  const expenseCategories = new Map<string, number>();
  for (const e of periodExpenseRows) expenseCategories.set(e.category, (expenseCategories.get(e.category) ?? 0) + e.amount);
  function exportExpenses() {
    const url = URL.createObjectURL(new Blob([expenseCsv(periodExpenseRows)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `demo-expenses-${from}-to-${to}.csv`; document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  const periodCreditPayments = creditPayments.filter(p => { const d = localDate(new Date(p.createdAt)); return d >= from && d <= to; }).reduce((sum, p) => sum + p.amount, 0);
  const repaymentsBySale = new Map<string, number>();
  for (const p of creditPayments) repaymentsBySale.set(p.saleId, (repaymentsBySale.get(p.saleId) ?? 0) + p.amount);
  const creditReductions = new Map<string, number>();
  for (const refund of refunds) creditReductions.set(refund.saleId, (creditReductions.get(refund.saleId) ?? 0) + (refund.creditApplied ?? 0));
  const outstandingCredit = sales.filter(s => s.creditDueDate).reduce((sum, s) => sum + s.total - (s.payments ?? []).reduce((n, p) => n + p.amount, 0) - (repaymentsBySale.get(s.id) ?? 0) - (creditReductions.get(s.id) ?? 0), 0);
  const discounts = filtered.reduce((sum, s) => sum + (s.itemDiscount ?? 0) + (s.billDiscount ?? 0), 0);
  const byMethod = methods.map(method => ({ method, amount: filtered.reduce((sum, s) => sum + (s.payments ? s.payments.filter(p => p.method === method).reduce((n, p) => n + p.amount, 0) : s.payment === method ? s.total : 0), 0) }));
  return <div className="report-flow"><div className="form-grid report-dates"><label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e => setTo(e.target.value)}/></label></div>{(!from || !to || from > to) ? <p className="form-error" role="alert">Choose a valid date range.</p> : <><div className="report-highlight"><span>DEMO SALES INCL. TAX LESS REFUNDS</span><strong>{formatMoney(total)}</strong><small>{filtered.length} completed {filtered.length === 1 ? 'sale' : 'sales'} in this period</small></div><div className="report-line"><span>Sales after discounts, incl. tax</span><strong>{formatMoney(salesTotal)}</strong></div><div className="report-line"><span>Return value recorded</span><strong>− {formatMoney(returned)}</strong></div><div className="report-line"><span>Discounts given</span><strong>{formatMoney(discounts)}</strong></div><div className="report-line"><span>Demo expenses in period</span><strong>{formatMoney(periodExpenses)}</strong></div><details className="discount-box"><summary>Expense details and CSV</summary><div className="customer-history"><p className="inventory-hint">Expense records for the selected dates; export is unencrypted.</p>{[...expenseCategories].map(([category, amount]) => <div className="report-line" key={category}><span>{category}</span><strong>{formatMoney(amount)}</strong></div>)}{periodExpenseRows.map(e => <div className="customer-history-row" key={e.id}><span>{e.date} · {e.kind} · {e.description} · {e.category} · {e.method}</span><strong>{formatMoney(e.amount)}</strong></div>)}{!periodExpenseRows.length && <p className="inventory-hint">No expenses in this period.</p>}<button type="button" className="secondary-button" disabled={!periodExpenseRows.length} onClick={exportExpenses}>Export expense CSV</button></div></details><div className="report-line"><span>Credit repayments in period</span><strong>{formatMoney(periodCreditPayments)}</strong></div><div className="report-line"><span>Outstanding credit now</span><strong>{formatMoney(outstandingCredit)}</strong></div><div className="inventory-subhead adjustment-head"><strong>Payment breakdown</strong><span>SALES ONLY</span></div>{byMethod.map(row => <div className="report-line" key={row.method}><span>{row.method}</span><strong>{formatMoney(row.amount)}</strong></div>)}<p className="payment-disclaimer">This is sales revenue, not profit. Return values include credit reduction as well as any paid portion; they are not necessarily cash refunds. Returns are included on the date recorded and may make the period negative. Payment breakdown shows payments recorded at sale only, not later credit repayments, refunds or cash change. Sales include credit, not just money received. Sales are shown after discounts and include any recorded additional tax. Discounts are shown separately for reference, not deducted again. Refunds include recorded tax. Expenses and reversals appear on their respective dates; reversals are not proof of cash received. Expenses are listed separately and are not deducted from sales revenue; this is not a profit calculation.</p></>}</div>;
}
