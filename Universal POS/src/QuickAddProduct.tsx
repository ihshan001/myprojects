import { useState, type FormEvent } from 'react';
import { PackagePlus } from 'lucide-react';
import { addProduct, parseMoneyInput, type Product, type Store } from './domain';

type Props = { store: Store; save: (next: Store) => Promise<boolean>; saveError: string; initialBarcode?: string; onBusyChange: (busy: boolean) => void; onAdded: (product: Product) => void };
export function QuickAddProduct({ store, save, saveError, initialBarcode = '', onBusyChange, onAdded }: Props) {
  const [form, setForm] = useState({ name: '', price: '', cost: '', stock: '1', barcode: initialBarcode });
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return;
    const stock = /^\d+$/.test(form.stock) ? Number(form.stock) : NaN;
    if (!Number.isSafeInteger(stock) || stock < 1) { setError('Enter at least one whole unit to add it to this sale.'); return; }
    setBusy(true); onBusyChange(true); setError('');
    try {
      const next = addProduct(store, { name: form.name, category: 'General', price: parseMoneyInput(form.price), cost: form.cost ? parseMoneyInput(form.cost) : 0, stock, color: 'peach', icon: 'package', barcode: form.barcode });
      if (await save(next)) onAdded(next.products[0]); else setError('Could not save the product. It was not added to the basket.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not add product.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <form className="form quick-add-form" onSubmit={submit}><div className="quick-add-intro"><span><PackagePlus size={21}/></span><div><strong>Add it and keep selling</strong><small>Create a simple demo product, then add one unit to the current basket.</small></div></div>
    <p className="inventory-hint">This saves a new product and its opening stock before adding it to the basket. The basket is not saved until the sale is held or completed. For variations, use Products instead.</p>
    {(saveError || error) && <p className="form-error" role="alert">{saveError || error}</p>}
    <label>Product name<input required maxLength={100} disabled={busy} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}/></label>
    <div className="form-grid"><label>Selling price (Rs.)<input required inputMode="decimal" placeholder="0.00" disabled={busy} value={form.price} onChange={e => setForm({ ...form, price: e.target.value })}/></label><label>Cost price (Rs.) <small>Optional</small><input inputMode="decimal" placeholder="0.00" disabled={busy} value={form.cost} onChange={e => setForm({ ...form, cost: e.target.value })}/></label></div>
    <label>Opening stock <small>At least 1 whole unit</small><input required inputMode="numeric" disabled={busy} value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })}/></label>
    <label>Barcode <small>Optional</small><input maxLength={80} disabled={busy} value={form.barcode} onChange={e => setForm({ ...form, barcode: e.target.value })}/></label>
    <button className="primary-button full" disabled={busy}>Save product &amp; add to sale</button>
  </form>;
}
