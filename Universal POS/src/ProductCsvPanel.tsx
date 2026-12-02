import { useRef, useState } from 'react';
import { Download, FileUp, ShieldCheck } from 'lucide-react';
import { appendImportedProducts, exportProductCsv, MAX_PRODUCT_CSV_BYTES, parseProductCsv, type ProductImport } from './productCsv';
import type { Store } from './domain';

export function ProductCsvPanel({ store, save, saveError }: { store: Store; save: (store: Store) => Promise<boolean>; saveError: string }) {
  const [preview, setPreview] = useState<ProductImport | null>(null);
  const [filename, setFilename] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const sequence = useRef(0);
  function download() {
    setError(''); setMessage('');
    try {
      const csv = exportProductCsv(store);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a'); link.href = url; link.download = 'universal-pos-products.csv'; document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setMessage('Product CSV download started.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not export products.'); }
  }
  async function choose(file?: File) {
    const current = ++sequence.current;
    setPreview(null); setFilename(''); setConfirm(false); setError(''); setMessage('');
    if (!file) { setBusy(false); return; }
    setBusy(true);
    try {
      if (file.size > MAX_PRODUCT_CSV_BYTES) throw new Error('Product file is too large (2 MB maximum).');
      const parsed = parseProductCsv(await file.text());
      appendImportedProducts(store, parsed); // detect name conflicts before confirmation
      if (current === sequence.current) { setPreview(parsed); setFilename(file.name); }
    } catch (e) { if (current === sequence.current) setError(e instanceof Error ? e.message : 'Could not read the product file.'); }
    finally { if (current === sequence.current) setBusy(false); }
  }
  async function importProducts() {
    if (!preview || !confirm || busy) return;
    setBusy(true); setError('');
    try {
      const next = appendImportedProducts(store, preview);
      if (await save(next)) { setMessage(`${preview.products.length} products imported with opening stock.`); setPreview(null); setConfirm(false); }
      else setError('Import failed; no products were added.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not import products.'); }
    finally { setBusy(false); }
  }
  return <div className="backup-panel"><div className="backup-warning"><ShieldCheck size={18}/><span><strong>Products only, not a backup</strong><small>Files are unencrypted. Stock is imported as new opening stock; sales and history are not included. Existing products are never replaced.</small></span></div><div className="backup-section"><div className="inventory-subhead"><strong>Export products</strong><span>CSV SPREADSHEET</span></div><p className="inventory-hint">Includes variations, prices, current stock and product details. Images, descriptions, stock thresholds and category icons are not included; use a JSON backup for those. Preserve SKU and barcode columns as text in spreadsheet apps.</p><button className="secondary-button backup-button" onClick={download} disabled={busy}><Download size={16}/> Download product CSV</button></div><div className="backup-section"><div className="inventory-subhead"><strong>Import products</strong><span>ADDS NEW PRODUCTS</span></div><p className="inventory-hint">Choose a Universal POS product CSV. Duplicate names and invalid rows are rejected; nothing is saved until you confirm. Use the template to prepare a file.</p><a className="text-link" href="/product-template.csv" download>Download CSV template</a><label className="backup-file"><FileUp size={17}/> Choose product CSV<input className="sr-only" type="file" accept=".csv,text/csv" disabled={busy} onChange={e => { void choose(e.target.files?.[0]); e.target.value = ''; }}/></label>{preview && <div className="backup-preview"><div className="backup-preview-title"><ShieldCheck size={18}/><span><strong>Ready to import</strong><small>{filename}</small></span></div><p>{preview.products.length} products · {preview.rowCount} rows · {preview.products.reduce((n, p) => n + (p.variants?.length ?? 0), 0)} variations</p><label className="backup-confirm"><input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)}/><span>Add these products and record their quantities as opening stock.</span></label><button className="primary-button full" disabled={!confirm || busy} onClick={importProducts}>Import products</button></div>}</div>{message && <p className="inventory-success" role="status">{message}</p>}{(saveError || error) && <p className="form-error inventory-feedback" role="alert">{saveError || error}</p>}</div>;
}
