import { useState } from 'react';
import { Clock3, Trash2 } from 'lucide-react';
import { deleteHeldSale, resumeHeldSale, resolveLine, formatMoney, type CartLine, type Store } from './domain';

export function HeldSales({ store, cartIsEmpty, activeHeldId, save, onResume, saveError, onBusyChange }: { store: Store; cartIsEmpty: boolean; activeHeldId: string | null; save: (next: Store) => Promise<boolean>; onResume: (cart: CartLine[], id: string) => void; saveError: string; onBusyChange: (busy: boolean) => void }) {
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const held = store.heldSales ?? [];
  function resume(id: string) {
    if (!cartIsEmpty || activeHeldId) { setError('Hold or finish the current basket before resuming another sale.'); return; }
    try { onResume(resumeHeldSale(store, id), id); } catch (e) { setError(e instanceof Error ? e.message : 'Could not resume.'); }
  }
  async function remove(id: string) {
    setBusy(true); onBusyChange(true); setError('');
    try { if (await save(deleteHeldSale(store, id))) setPendingDelete(null); else setError('Could not delete the held sale.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete the held sale.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <div className="held-sales"><p className="inventory-hint">Held sales don't reserve stock or lock prices. Resuming uses current prices and requires enough active stock. Changes made after resuming are not saved until you hold again or complete the sale. Checkout customer, tax, discounts and payments are not saved in a hold.</p>{!cartIsEmpty && <p className="inventory-hint">Hold or finish the current basket before resuming another.</p>}{(saveError || error) && <p className="form-error" role="alert">{saveError || error}</p>}{!held.length ? <p className="inventory-hint">No held sales yet.</p> : held.map(item => { let estimate = 0; let available = true; for (const line of item.items) { try { estimate += resolveLine(store, line).price * line.quantity; if (!Number.isSafeInteger(estimate)) available = false; } catch { available = false; } } return <section className="held-card" key={item.id}><div className="held-heading"><Clock3 size={17}/><div><strong>{item.label}</strong><small>Reference {item.id.slice(0, 8)} · Created {new Date(item.createdAt).toLocaleString('en-LK')}</small><small>Updated {new Date(item.updatedAt).toLocaleString('en-LK')}</small></div></div><ul>{item.items.map(line => { let name = 'Unavailable item'; try { name = resolveLine(store, line).name; } catch { /* Keep the original held record intact. */ } return <li key={JSON.stringify([line.productId, line.variantId ?? null])}>{name} × {line.quantity}</li>; })}</ul><p className="held-estimate">Current price estimate: <strong>{available ? formatMoney(estimate) : 'Unavailable'}</strong> <small>before discounts and tax</small></p>{activeHeldId === item.id ? <p className="inventory-hint">Currently open in your basket.</p> : <div className="held-actions"><button className="secondary-button" disabled={!cartIsEmpty || !!activeHeldId || busy} onClick={() => resume(item.id)}>Resume {item.label}</button><button className="text-link" disabled={busy} onClick={() => setPendingDelete(item.id)}><Trash2 size={15}/> Delete</button></div>}{pendingDelete === item.id && <div className="held-confirm"><p>Delete “{item.label}”? This cannot be undone.</p><button className="secondary-button" disabled={busy} onClick={() => setPendingDelete(null)}>Cancel</button><button className="secondary-button" disabled={busy} onClick={() => void remove(item.id)}>Confirm delete</button></div>}</section>; })}</div>;
}
