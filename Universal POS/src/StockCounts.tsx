import { useState, type FormEvent } from 'react';
import { recordStockCount } from './stockCounts';
import { resolveLine, type Store } from './domain';

type Props = { store: Store; save: (next: Store) => Promise<boolean>; saveError: string; onBusyChange: (busy: boolean) => void };
type Draft = { productId: string; variantId?: string; name: string; expected: number; counted: string };
export function StockCounts({ store, save, saveError, onBusyChange }: Props) {
  const [selected, setSelected] = useState(''); const [draft, setDraft] = useState<Draft[]>([]);
  const [reason, setReason] = useState(''); const [confirm, setConfirm] = useState(false); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [message, setMessage] = useState('');
  const options = store.products.flatMap(p => p.variants === undefined ? [{ productId: p.id, name: p.name, stock: p.stock, variantId: undefined as string | undefined }] : p.variants.map(v => ({ productId: p.id, variantId: v.id, name: `${p.name} · ${v.name}${v.active === false ? ' (inactive)' : ''}`, stock: v.stock })));
  const key = (productId: string, variantId?: string) => JSON.stringify([productId, variantId ?? null]);
  function add() {
    const choice = options.find(o => key(o.productId, o.variantId) === selected);
    if (!choice || draft.some(d => key(d.productId, d.variantId) === selected)) { setError('Choose a different item to count.'); return; }
    setDraft([...draft, { ...choice, expected: choice.stock, counted: '' }]); setSelected(''); setConfirm(false); setError(''); setMessage('');
  }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (busy || !confirm) return;
    setBusy(true); onBusyChange(true); setError(''); setMessage('');
    try {
      const lines = draft.map(d => ({ productId: d.productId, ...(d.variantId ? { variantId: d.variantId } : {}), expected: d.expected, counted: /^\d+$/.test(d.counted) ? Number(d.counted) : NaN }));
      const next = recordStockCount(store, lines, reason);
      if (await save(next)) { setDraft([]); setReason(''); setConfirm(false); setMessage('Demo stock count recorded.'); }
      else setError('Could not save the count. No changes were saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save the count.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <div className="customers-flow"><p className="inventory-hint">Fictional demo data only. Count selected whole-unit products or variations, then review and save once. Differences create linked stock movements; matching counts are kept in the count record. Counts do not reserve stock. If the expected quantity changes, remove and re-add that item before saving. A stale workspace must be reloaded. Local records and backups are unencrypted.</p>
    {(saveError || error) && <p role="alert" className="form-error">{saveError || error}</p>}{message && <p role="status" className="inventory-success">{message}</p>}
    <div className="form customer-form"><label>Item to count<select value={selected} disabled={busy} onChange={e => setSelected(e.target.value)}><option value="">Choose product or variation</option>{options.map(o => <option key={key(o.productId, o.variantId)} value={key(o.productId, o.variantId)}>{o.name} · {o.stock} expected</option>)}</select></label><button className="secondary-button" type="button" disabled={busy || !selected || draft.length >= 100} onClick={add}>Add count item</button></div>
    {!!draft.length && <form className="form customer-form" onSubmit={submit}><h3>Review count</h3>{draft.map((line, i) => {
      let current: number | undefined; try { current = resolveLine(store, line).stock; } catch { /* Missing item will be rejected when saving. */ }
      return <div className="backup-section" key={key(line.productId, line.variantId)}><strong>{line.name}</strong><p className="inventory-hint">Expected when added: {line.expected}{current !== line.expected ? ' · Stock changed — start again' : ''}{/^\d+$/.test(line.counted) && Number.isSafeInteger(Number(line.counted)) ? ` · Difference: ${Number(line.counted) - line.expected > 0 ? '+' : ''}${Number(line.counted) - line.expected}` : ''}</p><label>Counted quantity for {line.name}<input required inputMode="numeric" disabled={busy} value={line.counted} onChange={e => { setDraft(currentDraft => currentDraft.map((d, index) => index === i ? { ...d, counted: e.target.value } : d)); setConfirm(false); }}/></label><button type="button" className="text-link" disabled={busy} onClick={() => { setDraft(draft.filter((_, index) => index !== i)); setConfirm(false); }}>Remove {line.name}</button></div>;
    })}<label>Stock count reason<input maxLength={100} required disabled={busy} value={reason} onChange={e => { setReason(e.target.value); setConfirm(false); }}/></label><label className="refund-confirm"><input type="checkbox" checked={confirm} disabled={busy} onChange={e => setConfirm(e.target.checked)}/> I checked each count and understand stock differences will be applied.</label><button className="primary-button full" disabled={busy || !confirm}>Save stock count</button><button type="button" className="text-link" disabled={busy} onClick={() => { setDraft([]); setConfirm(false); setReason(''); }}>Discard count draft</button></form>}
    <section className="customer-history"><h3>Saved demo counts</h3>{(store.stockCounts ?? []).length ? (store.stockCounts ?? []).map(count => <details className="backup-section" key={count.id}><summary>{new Date(count.createdAt).toLocaleString('en-LK')} · {count.reason} · {count.items.length} items</summary>{count.items.map((item, index) => <div className="report-line" key={index}><span>{item.name} · expected {item.expected} · counted {item.counted}</span><strong>{item.counted - item.expected > 0 ? '+' : ''}{item.counted - item.expected}</strong></div>)}</details>) : <p className="inventory-hint">No stock count sessions yet.</p>}</section>
  </div>;
}
