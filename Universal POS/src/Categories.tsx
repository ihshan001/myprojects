import { useState, type FormEvent } from 'react';
import { Package, Shirt, ShoppingBag, Coffee, BookOpen, ShoppingBasket, Sparkles, type LucideIcon } from 'lucide-react';
import { categoryIcons, deleteCategory, listCategories, saveCategory, type Category } from './categories';
import type { Store } from './domain';
const icons: Record<Category['icon'], LucideIcon> = { package: Package, shirt: Shirt, bag: ShoppingBag, coffee: Coffee, book: BookOpen, bottle: ShoppingBasket, sparkles: Sparkles };
export function Categories({ store, save, onChanged, onBusyChange }: { store: Store; save: (next: Store) => Promise<boolean>; onChanged: () => void; onBusyChange: (busy: boolean) => void }) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | null | undefined>(undefined);
  const [name, setName] = useState(''); const [icon, setIcon] = useState<Category['icon']>('package');
  const [deleting, setDeleting] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const [error, setError] = useState(''); const [message, setMessage] = useState('');
  const categories = listCategories(store).filter(item => item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  function edit(category?: Category) { setEditing(category?.name ?? null); setName(category?.name ?? ''); setIcon(category?.icon ?? 'package'); setError(''); setMessage(''); setDeleting(null); }
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy || editing === undefined) return; setBusy(true); onBusyChange(true); setError('');
    try { if (await save(saveCategory(store, editing, { name, icon }))) { setEditing(undefined); setMessage('Category saved.'); onChanged(); } else setError('Could not save category.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not save category.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  async function remove(category: string) {
    if (busy) return; setBusy(true); onBusyChange(true); setError('');
    try { if (await save(deleteCategory(store, category))) { setDeleting(null); setMessage('Category deleted.'); onChanged(); } else setError('Could not delete category.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete category.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <div className="categories-panel"><p className="inventory-hint">Categories are local to this demo. Renaming updates the products using it; move products before deleting a category.</p><label className="form">Search categories<input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search categories"/></label><button type="button" className="secondary-button" disabled={busy} onClick={() => edit()}>Add category</button>{error && <p className="form-error" role="alert">{error}</p>}{message && <p className="inventory-success" role="status">{message}</p>}
    {editing !== undefined && <form className="form category-form" onSubmit={submit}><label>Category name<input required maxLength={50} value={name} disabled={busy} onChange={e => setName(e.target.value)}/></label><label>Category icon<select value={icon} disabled={busy} onChange={e => setIcon(e.target.value as Category['icon'])}>{categoryIcons.map(item => <option value={item} key={item}>{item}</option>)}</select></label><div className="receipt-actions"><button type="submit" disabled={busy} className="primary-button">Save category</button><button type="button" disabled={busy} className="secondary-button" onClick={() => setEditing(undefined)}>Cancel</button></div></form>}
    <div className="category-list">{categories.length ? categories.map(category => { const Icon = icons[category.icon]; const count = store.products.filter(product => product.category.trim().toLocaleLowerCase() === category.name.toLocaleLowerCase()).length; return <div className="category-row" key={category.name}><span className="menu-icon peach"><Icon size={19}/></span><span><strong>{category.name}</strong><small>{count} {count === 1 ? 'product' : 'products'}</small></span><button type="button" className="text-link" disabled={busy} onClick={() => edit(category)} aria-label={`Edit category ${category.name}`}>Edit</button>{deleting === category.name ? <><button type="button" className="text-link" disabled={busy} onClick={() => void remove(category.name)} aria-label={`Confirm delete category ${category.name}`}>Confirm delete</button><button type="button" className="text-link" onClick={() => setDeleting(null)}>Cancel</button></> : <button type="button" className="text-link" disabled={busy} onClick={() => { setDeleting(category.name); setError(''); }} aria-label={`Delete category ${category.name}`}>Delete</button>}</div>; }) : <p className="inventory-hint">No matching categories.</p>}</div>
  </div>;
}
