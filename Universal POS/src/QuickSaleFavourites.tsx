import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { FAVOURITE_LIMIT, saveFavourites } from './quickSale';
import type { Store } from './domain';

type Props = { store: Store; save: (next: Store) => Promise<boolean>; saveError: string; onBusyChange: (busy: boolean) => void; onDone: () => void };
export function QuickSaleFavourites({ store, save, saveError, onBusyChange, onDone }: Props) {
  const [ids, setIds] = useState(() => [...(store.favouriteProductIds ?? [])]);
  const [choice, setChoice] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const available = store.products.filter(p => !ids.includes(p.id));
  function move(index: number, delta: number) {
    const next = [...ids]; const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]]; setIds(next);
  }
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true); onBusyChange(true); setError('');
    try { if (await save(saveFavourites(store, ids))) onDone(); else setError('Could not save favourites. No changes were saved.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save favourites.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <form className="form favourites-manager" onSubmit={submit}>
    <p className="inventory-hint">Pin up to 50 products for quick access. Favourites use current prices and stock; choosing a product with variations still asks for a variation. This is local demo data, not a shortcut around checkout.</p>
    {(saveError || error) && <p role="alert" className="form-error">{saveError || error}</p>}
    <label>Choose a product to pin<select value={choice} disabled={busy} onChange={e => setChoice(e.target.value)}><option value="">Choose a product</option>{available.map(p => <option key={p.id} value={p.id}>{p.name}{p.active === false ? ' (inactive)' : ''}</option>)}</select></label>
    <button type="button" className="secondary-button" disabled={busy || !choice || ids.length >= FAVOURITE_LIMIT} onClick={() => { if (available.some(p => p.id === choice)) setIds([...ids, choice]); setChoice(''); }}>Add favourite</button>
    <div className="inventory-subhead"><strong>Favourites in display order</strong><span>{ids.length} / {FAVOURITE_LIMIT}</span></div>
    {ids.length ? <ol className="favourites-order">{ids.map((id, index) => { const p = store.products.find(product => product.id === id); if (!p) return null; return <li key={id}><span><strong>{p.name}</strong><small>{p.active === false ? 'Inactive · ' : ''}{p.category}</small></span><div><button type="button" className="icon-button" aria-label={`Move ${p.name} up`} disabled={busy || index === 0} onClick={() => move(index, -1)}><ArrowUp size={16}/></button><button type="button" className="icon-button" aria-label={`Move ${p.name} down`} disabled={busy || index === ids.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16}/></button><button type="button" className="icon-button" aria-label={`Remove ${p.name} from favourites`} disabled={busy} onClick={() => setIds(ids.filter(item => item !== id))}><Trash2 size={16}/></button></div></li>; })}</ol> : <p className="inventory-hint">No favourites pinned yet.</p>}
    <button className="primary-button full" disabled={busy}>Save favourites</button>
  </form>;
}
