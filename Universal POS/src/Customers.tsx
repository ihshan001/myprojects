import { useState, type FormEvent } from 'react';
import { Plus, Search, UsersRound } from 'lucide-react';
import { CustomerCredit } from './CustomerCredit';
import { addCustomer, updateCustomer, type Customer, type CustomerDetails } from './customers';
import { returnedQuantities } from './returns';
import { formatMoney, type Store } from './domain';

const empty: CustomerDetails = { name: '', phone: '', address: '', note: '' };
type Props = { store: Store; save: (next: Store) => Promise<boolean>; saveError: string; onBusyChange: (busy: boolean) => void };
export function Customers({ store, save, saveError, onBusyChange }: Props) {
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Customer | 'new' | null>(null);
  const [form, setForm] = useState<CustomerDetails>(empty);
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const customers = store.customers ?? [];
  const list = customers.filter(c => (showArchived || !c.archived) && `${c.name} ${c.phone}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  function edit(customer: Customer | 'new') {
    setError(''); setMessage(''); setEditing(customer);
    setForm(customer === 'new' ? { ...empty } : { name: customer.name, phone: customer.phone, address: customer.address, note: customer.note });
    setArchived(customer !== 'new' && customer.archived);
  }
  const history = editing && editing !== 'new' ? store.sales.filter(sale => sale.customerId === editing.id) : [];
  const refunds = store.refunds ?? [];
  const refunded = (saleId: string) => refunds.filter(item => item.saleId === saleId).reduce((sum, item) => sum + item.amount, 0);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !editing) return;
    setError(''); setMessage(''); setBusy(true); onBusyChange(true);
    try {
      const next = editing === 'new' ? addCustomer(store, form) : updateCustomer(store, editing.id, form, archived);
      if (await save(next)) { setEditing(null); setMessage(editing === 'new' ? 'Demo customer added.' : 'Demo customer updated.'); }
      else setError('Could not save the customer; no changes were saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save customer.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <div className="customers-flow"><p className="inventory-hint">Demo only: records and backups are unencrypted on this device. Use fictional details, not real customer information. Sales and demo credit can be linked at checkout; payments are recorded, not processed.</p>
    {(saveError || error) && <p className="form-error inventory-feedback" role="alert">{saveError || error}</p>}{message && <p className="inventory-success" role="status">{message}</p>}
    {editing ? <form className="form customer-form" onSubmit={submit}><div className="inventory-subhead"><strong>{editing === 'new' ? 'Add demo customer' : 'Edit demo customer'}</strong><button type="button" className="text-link" disabled={busy} onClick={() => { setEditing(null); setError(''); }}>Cancel</button></div><label>Customer name<input autoFocus disabled={busy} required maxLength={100} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label><label>Phone <small>Optional</small><input type="tel" disabled={busy} maxLength={40} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}/></label><label>Address <small>Optional</small><input disabled={busy} maxLength={200} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })}/></label><label>Note <small>Optional</small><input disabled={busy} maxLength={500} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })}/></label>{editing !== 'new' && <label>Status<select disabled={busy} value={archived ? 'archived' : 'active'} onChange={e => setArchived(e.target.value === 'archived')}><option value="active">Active</option><option value="archived">Archived</option></select></label>}<button className="primary-button full" type="submit" disabled={busy}>{editing === 'new' ? 'Add customer' : 'Save customer'}</button>{editing !== 'new' && <section className="customer-history"><h3>Demo purchase history</h3><p className="inventory-hint">{history.length} {history.length === 1 ? 'sale' : 'sales'} · Total after refunds: {formatMoney(history.reduce((sum, sale) => sum + sale.total - refunded(sale.id), 0))}.</p>{history.map(sale => <div className="customer-history-row" key={sale.id}><span>{new Date(sale.createdAt).toLocaleString('en-LK')} · {refunds.some(r => r.saleId === sale.id) ? (returnedQuantities(sale, refunds).every((qty, i) => qty === sale.items[i].quantity) ? 'Fully refunded' : 'Partially refunded') : sale.payment}</span><strong>{formatMoney(sale.total)}</strong></div>)}</section>}</form> : <><div className="customer-toolbar"><label className="search-box"><Search size={17}/><input aria-label="Search customers" value={search} placeholder="Search by name or phone" onChange={e => setSearch(e.target.value)}/></label><button className="secondary-button" type="button" onClick={() => edit('new')}><Plus size={15}/> Add customer</button></div><label className="customer-show-archived"><input type="checkbox" checked={showArchived} onChange={e => setShowArchived(e.target.checked)}/> Show archived</label><div className="customer-list">{list.length ? list.map(c => <button className="customer-card" type="button" key={c.id} onClick={() => edit(c)} aria-label={`Edit customer ${c.name}`}><span className="customer-icon"><UsersRound size={18}/></span><span><strong>{c.name}</strong><small>{c.phone || 'No phone'}{c.archived ? ' · Archived' : ''}</small></span><span className="customer-edit">Edit</span></button>) : <p className="inventory-hint">{customers.length && search ? 'No customers match your search.' : 'No customers to show yet.'}</p>}</div></>}
    {editing && editing !== 'new' && <CustomerCredit key={editing.id} store={store} customerId={editing.id} save={save} saveError={saveError} onBusyChange={onBusyChange}/>}
  </div>;
}
