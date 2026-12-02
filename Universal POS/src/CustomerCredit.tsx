import { creditStatementCsv } from './creditStatement';
import { useState, type FormEvent } from 'react';
import { creditBalance, recordCreditPayment } from './credit';
import { expenseMethods } from './expenses';
import { formatMoney, parseMoneyInput, type PaymentMethod, type Store } from './domain';

type Props = { store: Store; customerId: string; save: (next: Store) => Promise<boolean>; saveError: string; onBusyChange: (busy: boolean) => void };
export function CustomerCredit({ store, customerId, save, saveError, onBusyChange }: Props) {
  const sales = store.sales.filter(sale => sale.customerId === customerId && sale.creditDueDate);
  const [selected, setSelected] = useState(''); const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Cash'); const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy) return; setBusy(true); onBusyChange(true); setError(''); setMessage('');
    try {
      const next = recordCreditPayment(store, selected, parseMoneyInput(amount), method, note);
      if (await save(next)) { setSelected(''); setAmount(''); setNote(''); setMessage('Demo credit payment recorded.'); }
      else setError('Could not save the payment; no changes were saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save payment.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  function exportStatement() {
    const url = URL.createObjectURL(new Blob([creditStatementCsv(store, customerId)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'demo-credit-statement.csv'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="customer-history"><h3>Demo credit statement</h3><p className="inventory-hint">Total outstanding: {formatMoney(sales.reduce((sum, sale) => sum + creditBalance(store, sale), 0))}. Payments are records only. Cash repayments are added to an open demo register; other methods are not.</p>
    <button type="button" className="secondary-button" disabled={!sales.length || busy} onClick={exportStatement}>Export credit statement CSV</button><p className="inventory-hint">Export is unencrypted. Return values include credit reduction and are not necessarily cash refunds.</p>{(saveError || error) && <p className="form-error" role="alert">{saveError || error}</p>}{message && <p className="inventory-success" role="status">{message}</p>}
    {sales.length ? sales.map(sale => <div className="backup-section" key={sale.id}><div className="report-line"><span>Due {sale.creditDueDate} · Sale {sale.id.slice(0, 8)}</span><strong>{formatMoney(creditBalance(store, sale))} due</strong></div><p className="inventory-hint">Original sale {formatMoney(sale.total)} · initial payment {formatMoney((sale.payments ?? []).reduce((sum, payment) => sum + payment.amount, 0))}</p>{(store.refunds ?? []).filter(r => r.saleId === sale.id).map(refund => <p className="inventory-hint" key={refund.id}>Return {formatMoney(refund.amount)} · Credit reduced {formatMoney(refund.creditApplied ?? 0)} · Cash recorded {refund.cashAmount === undefined ? 'not specified' : formatMoney(refund.cashAmount)}</p>)}{(store.creditPayments ?? []).filter(p => p.saleId === sale.id).map(payment => <p className="inventory-hint" key={payment.id}>{new Date(payment.createdAt).toLocaleString('en-LK')} · {payment.method} · {formatMoney(payment.amount)}{payment.note ? ` · ${payment.note}` : ''}</p>)}{creditBalance(store, sale) > 0 && <button className="secondary-button" type="button" disabled={busy} onClick={() => { setSelected(sale.id); setAmount(''); setError(''); setMessage(''); }}>Record credit payment for {sale.id.slice(0, 8)}</button>}{selected === sale.id && <form className="form customer-form" onSubmit={submit}><label>Credit payment amount (Rs.)<input required inputMode="decimal" disabled={busy} value={amount} onChange={e => setAmount(e.target.value)}/></label><label>Credit payment method<select disabled={busy} value={method} onChange={e => setMethod(e.target.value as PaymentMethod)}>{expenseMethods.map(m => <option key={m}>{m}</option>)}</select></label><label>Credit payment note <small>Optional</small><input maxLength={120} disabled={busy} value={note} onChange={e => setNote(e.target.value)}/></label><button className="secondary-button" disabled={busy}>Save credit payment</button><button type="button" className="text-link" disabled={busy} onClick={() => setSelected('')}>Cancel credit payment</button></form>}</div>) : <p className="inventory-hint">No demo credit sales for this customer.</p>}
  </section>;
}
