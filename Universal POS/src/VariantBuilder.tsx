import { useState } from 'react';
import { buildVariantNames, addVariantCombinations, saveVariantAxes, type VariantAxis } from './variantBuilder';
import type { Product, Store } from './domain';

type AxisDraft = { name: string; values: string };
export function VariantBuilder({ store, product, save }: { store: Store; product: Product; save: (next: Store) => Promise<boolean> }) {
  const [axes, setAxes] = useState<AxisDraft[]>(() => product.variantAxes?.map(a => ({ name: a.name, values: a.values.join(', ') })) ?? [{ name: 'Colour', values: '' }, { name: 'Size', values: '' }]);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  function asAxes(): VariantAxis[] { return axes.map(a => ({ name: a.name, values: a.values.split(',').map(value => value.trim()) })); }
  function update(index: number, patch: Partial<AxisDraft>) { setAxes(current => current.map((a, i) => i === index ? { ...a, ...patch } : a)); setPreview(null); setMessage(''); setError(''); }
  function review() { try { setPreview(buildVariantNames(asAxes())); setError(''); setMessage(''); } catch (e) { setPreview(null); setError(e instanceof Error ? e.message : 'Invalid variations.'); } }
  async function persist(action: 'save' | 'clear' | 'create') {
    if (busy || (action === 'create' && !preview)) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const next = action === 'create' ? addVariantCombinations(store, product.id, asAxes(), true) : saveVariantAxes(store, product.id, action === 'clear' ? [] : asAxes());
      if (await save(next)) {
        if (action === 'create') { const count = next.products.find(p => p.id === product.id)!.variants!.length - product.variants!.length; setMessage(`${count} variations added with zero stock.`); setPreview(null); }
        else setMessage(action === 'clear' ? 'Saved variation types removed. Existing variations were not changed.' : 'Variation types saved for this product. Existing variations were not changed.');
      } else setError('Could not save; no changes were made.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save variations.'); }
    finally { setBusy(false); }
  }
  return <details className="variant-add"><summary><span>+ Build variation combinations</span></summary><div className="form"><p className="inventory-hint">Save up to three reusable types for this product. Editing types does not rename or remove existing variations or change stock. Build adds missing structured combinations at the default price and zero stock.</p>{axes.map((axis, i) => <div className="variation-axis" key={i}><div className="form-grid"><label>Type {i + 1}<input disabled={busy} maxLength={30} value={axis.name} onChange={e => update(i, { name: e.target.value })}/></label><label>Values {i + 1}<input disabled={busy} placeholder="e.g. Blue, Green" value={axis.values} onChange={e => update(i, { values: e.target.value })}/></label></div>{axes.length > 1 && <button className="text-link" disabled={busy} type="button" onClick={() => { setAxes(axes.filter((_, j) => j !== i)); setPreview(null); setError(''); setMessage(''); }}>Remove type {i + 1}</button>}</div>)}{axes.length < 3 && <button className="text-link" disabled={busy} type="button" onClick={() => { setAxes([...axes, { name: '', values: '' }]); setPreview(null); }}>+ Add type</button>}<div className="receipt-actions"><button className="secondary-button" type="button" disabled={busy} onClick={() => void persist('save')}>Save variation types</button>{product.variantAxes && <button className="secondary-button" type="button" disabled={busy} onClick={() => void persist('clear')}>Remove saved types</button>}</div><button className="secondary-button" type="button" disabled={busy} onClick={review}>Preview combinations</button>{preview && <div className="backup-preview"><strong>{preview.length} combinations</strong><ul className="combination-preview">{preview.map(name => <li key={name}>{name}</li>)}</ul><button type="button" className="primary-button full" onClick={() => void persist('create')} disabled={busy}>Add these variations</button></div>}{error && <p className="form-error" role="alert">{error}</p>}{message && <p className="inventory-success" role="status">{message}</p>}</div></details>;
}
