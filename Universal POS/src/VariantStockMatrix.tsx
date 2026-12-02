import { useState, type FormEvent } from 'react';
import { applyStockMatrix, stockMatrix } from './variantStockMatrix';
import type { Product, Store } from './domain';

type Props = { store: Store; product: Product; save: (next: Store) => Promise<boolean>; onBusyChange: (busy: boolean) => void };
export function VariantStockMatrix({ store, product, save, onBusyChange }: Props) {
  let matrix;
  try { matrix = stockMatrix(store, product.id); }
  catch (e) { return <p className="inventory-hint">Stock matrix unavailable: {e instanceof Error ? e.message : 'check variation types'}.</p>; }
  return <MatrixEditor key={`${product.id}-${matrix.cells.map(c => c.variant.id).join('|')}`} {...{ store, product, save, matrix, onBusyChange }}/>;
}
function MatrixEditor({ store, product, save, matrix, onBusyChange }: Props & { matrix: ReturnType<typeof stockMatrix> }) {
  const [values, setValues] = useState(() => Object.fromEntries(matrix.cells.map(c => [c.variant.id, String(c.variant.stock)])));
  const [baseline, setBaseline] = useState(() => Object.fromEntries(matrix.cells.map(c => [c.variant.id, c.variant.stock])));
  const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState('');
  const find = (row: string, column: string) => matrix.cells.find(c => c.row === row && c.column === column);
  const parsed = (v: string) => /^\d+$/.test(v) && Number.isSafeInteger(Number(v)) ? Number(v) : NaN;
  const total = (cells: typeof matrix.cells) => { const numbers = cells.map(c => parsed(values[c.variant.id])); const result = numbers.reduce((a, b) => a + b, 0); return numbers.every(Number.isSafeInteger) && Number.isSafeInteger(result) ? String(result) : '—'; };
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy) return; setBusy(true); onBusyChange(true); setError(''); setMessage('');
    try {
      const next = applyStockMatrix(store, product.id, matrix.cells.map(c => ({ variantId: c.variant.id, expected: baseline[c.variant.id], counted: parsed(values[c.variant.id]) })), reason);
      if (await save(next)) { setBaseline(Object.fromEntries(matrix.cells.map(c => [c.variant.id, parsed(values[c.variant.id])]))); setReason(''); setMessage('Matrix stock adjustments recorded.'); }
      else setError('Could not save the matrix. No changes were saved.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save the matrix.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  return <details className="variant-add"><summary><span>Variant stock matrix</span></summary><p className="inventory-hint">Existing combinations with matching type/value pairs only. Missing cells are not created; inactive variations retain their stock and can be reactivated in Edit variation. Updates create stock adjustments with a reason. {matrix.outside > 0 ? `${matrix.outside} variation(s) are outside this matrix; product total includes them.` : ''}</p>
    <form className="form" onSubmit={submit}><div className="matrix-scroll"><table className="stock-matrix"><caption>{matrix.rowName} by {matrix.columnName}</caption><thead><tr><th scope="col">{matrix.rowName} / {matrix.columnName}</th>{matrix.columns.map(c => <th scope="col" key={c}>{c}</th>)}<th scope="col">Total</th></tr></thead><tbody>{matrix.rows.map(row => <tr key={row}><th scope="row">{row}</th>{matrix.columns.map(column => { const c = find(row, column); return <td key={column}>{c ? <><input aria-label={`${row} ${column} stock`} inputMode="numeric" value={values[c.variant.id]} disabled={busy} onChange={e => setValues(v => ({ ...v, [c.variant.id]: e.target.value }))}/>{c.variant.active === false && <small>Inactive</small>}</> : '—'}</td>; })}<td>{total(matrix.cells.filter(c => c.row === row))}</td></tr>)}<tr><th scope="row">Total</th>{matrix.columns.map(c => <td key={c}>{total(matrix.cells.filter(cell => cell.column === c))}</td>)}<td>{total(matrix.cells)}</td></tr></tbody></table></div><label>Matrix adjustment reason<input required maxLength={100} value={reason} disabled={busy} onChange={e => setReason(e.target.value)}/></label>{error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status" className="inventory-success">{message}</p>}<button type="submit" disabled={busy || !matrix.cells.length} className="secondary-button">Save matrix stock</button></form>
  </details>;
}
