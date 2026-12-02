import { useState, type FormEvent } from 'react';
import { ExpenseAttachmentInput } from './ExpenseAttachmentInput';
import { Plus, Wallet } from 'lucide-react';
import { addExpense, updateExpense, reverseExpense, expenseMethods, possibleDuplicateExpenses, type Expense, type ExpenseDetails } from './expenses';
import { formatMoney, parseMoneyInput, type PaymentMethod, type Store } from './domain';

type Props = { store: Store; save: (next: Store) => Promise<boolean>; saveError: string; onBusyChange: (busy: boolean) => void; startNew?: boolean };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
type Form = Omit<ExpenseDetails, 'amount'> & { amount: string };
const empty = (): Form => ({ description: '', category: '', amount: '', date: today(), method: 'Cash', note: '' });
export function Expenses({ store, save, saveError, onBusyChange, startNew = false }: Props) {
  const [editing, setEditing] = useState<Expense | 'new' | null>(startNew ? 'new' : null);
  const [form, setForm] = useState<Form>(empty);
  const [reverseId, setReverseId] = useState(''); const [reverseDate, setReverseDate] = useState(today); const [reverseReason, setReverseReason] = useState(''); const [reverseConfirm, setReverseConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [duplicateConfirmedKey, setDuplicateConfirmedKey] = useState('');
  const duplicates = editing ? possibleDuplicateExpenses(store.expenses ?? [], { ...form, amount: parseMoneyInput(form.amount) }, editing === 'new' ? undefined : editing.id) : [];
  const duplicateKey = duplicates.length ? JSON.stringify([form.description.trim().toLocaleLowerCase(), parseMoneyInput(form.amount), form.date, form.method, duplicates.map(e => e.id).sort()]) : '';
  const duplicateConfirmed = !duplicateKey || duplicateConfirmedKey === duplicateKey;
  function edit(expense: Expense | 'new') {
    setEditing(expense); setError(''); setMessage(''); setDuplicateConfirmedKey('');
    setForm(expense === 'new' ? empty() : { description: expense.description, category: expense.category, amount: (expense.amount / 100).toFixed(2), date: expense.date, method: expense.method, note: expense.note, attachment: expense.attachment });
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy || attachmentBusy || !editing || !duplicateConfirmed) return;
    setError(''); setMessage(''); setBusy(true); onBusyChange(true);
    try {
      const details = { ...form, amount: parseMoneyInput(form.amount) };
      const next = editing === 'new' ? addExpense(store, details) : updateExpense(store, editing.id, details);
      if (await save(next)) { setMessage(editing === 'new' ? 'Demo expense added.' : 'Demo expense updated.'); setEditing(null); }
      else setError('Could not save the expense; no changes were saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save expense.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  async function reverse(event: FormEvent) {
    event.preventDefault(); if (busy || !reverseConfirm || !reverseId) return;
    setBusy(true); onBusyChange(true); setError(''); setMessage('');
    try {
      if (await save(reverseExpense(store, reverseId, reverseDate, reverseReason))) { setReverseId(''); setReverseReason(''); setReverseConfirm(false); setMessage('Demo expense reversed. No money was moved.'); }
      else setError('Could not reverse the expense; no changes were saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not reverse the expense.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <div className="customers-flow"><p className="inventory-hint">Demo only: use fictional details. Records and backups are unencrypted on this device. New cash expenses link to an open demo register. Linked amounts and payment methods cannot be edited. Reversal preserves the original and does not move money.</p>
    {(saveError || error) && <p className="form-error inventory-feedback" role="alert">{saveError || error}</p>}{message && <p className="inventory-success" role="status">{message}</p>}
    {editing ? <form className="form customer-form" onSubmit={submit}>
      <div className="inventory-subhead"><strong>{editing === 'new' ? 'Add demo expense' : editing.reversal ? 'View reversed expense' : 'Edit demo expense'}</strong><button type="button" className="text-link" disabled={busy || attachmentBusy} onClick={() => { setEditing(null); setError(''); }}>Cancel</button></div>
      <label>Description<input autoFocus required maxLength={120} disabled={busy} value={form.description} onChange={e => { setDuplicateConfirmedKey(''); setForm({ ...form, description: e.target.value }); }}/></label>
      <label>Category<input required maxLength={60} disabled={busy} placeholder="e.g. Rent or electricity" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}/></label>
      <label>Amount (Rs.)<input required inputMode="decimal" disabled={busy} placeholder="0.00" value={form.amount} onChange={e => { setDuplicateConfirmedKey(''); setForm({ ...form, amount: e.target.value }); }}/></label>
      <label>Date<input type="date" required disabled={busy} value={form.date} onChange={e => { setDuplicateConfirmedKey(''); setForm({ ...form, date: e.target.value }); }}/></label>
      <label>Payment method<select disabled={busy} value={form.method} onChange={e => { setDuplicateConfirmedKey(''); setForm({ ...form, method: e.target.value as PaymentMethod }); }}>{expenseMethods.map(method => <option key={method}>{method}</option>)}</select></label>
      <label>Note <small>Optional</small><input maxLength={500} disabled={busy} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })}/></label>
      <ExpenseAttachmentInput value={form.attachment} onChange={attachment => setForm(current => ({ ...current, attachment }))} onBusyChange={value => { setAttachmentBusy(value); onBusyChange(value); }} disabled={busy}/>
      {duplicates.length > 0 && <div className="backup-warning" role="status"><div><strong>Possible duplicate expense</strong><small>{duplicates.length} existing {duplicates.length === 1 ? 'expense has' : 'expenses have'} the same description, date, amount and method. This is only a warning; they may be different expenses.</small><label className="refund-confirm"><input type="checkbox" disabled={busy || attachmentBusy} checked={duplicateConfirmed} onChange={e => setDuplicateConfirmedKey(e.target.checked ? duplicateKey : '')}/> I reviewed the possible match and want to save this expense.</label></div></div>}
      <button className="primary-button full" type="submit" disabled={busy || attachmentBusy || !duplicateConfirmed || editing !== 'new' && !!editing.reversal}>{editing === 'new' ? 'Add expense' : 'Save expense'}</button>
    </form> : <><div className="customer-toolbar"><strong>Demo expenses ({(store.expenses ?? []).length})</strong><button className="secondary-button" type="button" onClick={() => edit('new')}><Plus size={15}/> Add expense</button></div><div className="customer-list">{(store.expenses ?? []).length ? (store.expenses ?? []).map(expense => <div className="backup-section" key={expense.id}><button className="customer-card" type="button" onClick={() => edit(expense)} aria-label={`${expense.reversal ? 'View' : 'Edit'} expense ${expense.description}`}><span className="customer-icon"><Wallet size={18}/></span><span><strong>{expense.description}</strong><small>{expense.date} · {expense.category} · {expense.method}{expense.attachment ? ' · Attachment' : ''}{expense.reversal ? ' · Reversed' : ''}</small></span><span className="customer-edit">{formatMoney(expense.amount)}</span></button>{expense.reversal ? <p className="inventory-hint">Reversed {expense.reversal.date} · {expense.reversal.reason}. No money was moved.</p> : <button type="button" className="text-link" disabled={busy} onClick={() => { setReverseId(expense.id); setReverseDate(today()); setReverseReason(''); setReverseConfirm(false); setError(''); setMessage(''); }}>Reverse expense {expense.description}</button>}{reverseId === expense.id && !expense.reversal && <form className="form customer-form" onSubmit={reverse}><p className="inventory-hint">For a mistaken record, not an actual refund. It appears as a negative expense on the reversal date. An original cash entry is reversed only if its register is still open; closed registers stay unchanged. No money is moved.</p><label>Reversal date<input type="date" required disabled={busy} value={reverseDate} onChange={e => { setReverseDate(e.target.value); setReverseConfirm(false); }}/></label><label>Reversal reason<input required maxLength={120} disabled={busy} value={reverseReason} onChange={e => { setReverseReason(e.target.value); setReverseConfirm(false); }}/></label><label className="refund-confirm"><input type="checkbox" disabled={busy} checked={reverseConfirm} onChange={e => setReverseConfirm(e.target.checked)}/> I confirm this expense record is mistaken and should be reversed.</label><button className="secondary-button" disabled={busy || !reverseConfirm}>Confirm expense reversal</button><button className="text-link" type="button" disabled={busy} onClick={() => setReverseId('')}>Keep expense</button></form>}</div>) : <p className="inventory-hint">No demo expenses yet.</p>}</div></>}
  </div>;
}
