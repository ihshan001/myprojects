import { useState } from 'react';
import { Check, Printer, Share2 } from 'lucide-react';
import { DEFAULT_PRINTER_SETTINGS, openBrowserReceiptPrint } from './printerSettings';
import { creditBalance } from './credit';
import { quoteReturn, returnedQuantities } from './returns';
import { formatMoney, parseMoneyInput, refundSale, partialRefundSale, type ReturnItem, type Sale, type Store } from './domain';

type Props = { store: Store; sale: Sale; save: (next: Store) => Promise<boolean>; saveError: string; onBusyChange: (busy: boolean) => void; onDone: () => void };
export function receiptText(shop: string, sale: Sale, refundStatus: string, creditDue?: number) {
  return [shop, 'DEMO RECEIPT', ...(sale.kind === 'manual' ? [`MANUAL BILL · no stock deduction`, sale.manualDescription || 'No description', `Amount: ${formatMoney(sale.manualAmount ?? 0)}`] : []), `Sale ${sale.id}`, new Date(sale.createdAt).toLocaleString('en-LK'), ...(sale.customerName ? [`Customer: ${sale.customerName}`] : []), ...sale.items.map(i => `${i.quantity} × ${i.name}: ${formatMoney(i.quantity * (i.price - (i.discountPerItem ?? 0)))}${i.discountPerItem ? ` (${formatMoney(i.discountPerItem)} off each)` : ''}`), ...(sale.billDiscount ? [`Bill discount: −${formatMoney(sale.billDiscount)}`] : []), ...(sale.taxRateBps ? [`Additional tax (${sale.taxRateBps / 100}%): ${formatMoney(sale.tax ?? 0)}`] : []), `Total: ${formatMoney(sale.total)}`, ...(sale.payments ? sale.payments.map(p => `${p.method}: ${formatMoney(p.amount)}${p.tendered !== undefined && p.tendered !== p.amount ? ` (received ${formatMoney(p.tendered)})` : ''}`) : [`Recorded method: ${sale.payment}`]), ...((sale.change ?? 0) > 0 ? [`Change: ${formatMoney(sale.change!)}`] : []), ...(sale.creditDueDate ? [`Credit due date: ${sale.creditDueDate}`, `Outstanding credit: ${formatMoney(creditDue ?? 0)}`] : []), ...(refundStatus ? [refundStatus] : []), 'Demo only. Payment is not processed or verified.'].join('\n');
}
export function SaleReceipt({ store, sale, save, saveError, onBusyChange, onDone }: Props) {
  const outstanding = creditBalance(store, sale);
  const refunds = (store.refunds ?? []).filter(item => item.saleId === sale.id);
  const refundedTotal = refunds.reduce((sum, refund) => sum + refund.amount, 0);
  const returned = returnedQuantities(sale, refunds);
  const remaining = sale.items.map((item, index) => item.quantity - returned[index]);
  const fullyReturned = sale.kind === 'manual' ? false : remaining.every(count => count === 0);
  const [returning, setReturning] = useState<'full' | 'partial' | null>(null);
  const [quantities, setQuantities] = useState<string[]>(sale.items.map(() => ''));
  const [restock, setRestock] = useState<boolean[]>(sale.items.map(() => true));
  let partialItems: ReturnItem[] = [];
  let quoteError = ''; let quoteAmount: number | null = null;
  try {
    if (quantities.some(value => value !== '' && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))))) throw new Error('Enter whole-number return quantities.');
    partialItems = quantities.flatMap((value, index) => value && Number(value) > 0 ? [{ saleItemIndex: index, quantity: Number(value), restock: restock[index] }] : []);
    if (partialItems.length) quoteAmount = quoteReturn(sale, refunds, partialItems).amount;
  } catch (e) { quoteError = e instanceof Error ? e.message : 'Invalid return.'; }
  const refundStatus = refunds.length ? `${fullyReturned ? 'FULL' : 'PARTIAL'} REFUND RECORDED · ${formatMoney(refundedTotal)}` : '';
  const [reason, setReason] = useState('');
  const [cashRefund, setCashRefund] = useState('0');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function submitRefund() {
    if (busy || !confirmed) return;
    setBusy(true); onBusyChange(true); setError('');
    try { const next = returning === 'full' ? refundSale(store, sale.id, reason, new Date(), parseMoneyInput(cashRefund)) : partialRefundSale(store, sale.id, partialItems, reason, new Date(), parseMoneyInput(cashRefund)); if (await save(next)) { setReturning(null); setQuantities(sale.items.map(() => '')); setMessage(returning === 'full' ? 'Full demo refund recorded and stock restored.' : 'Demo return recorded. Stock updated where selected.'); } else setError('Could not save the refund.'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not record the refund.'); }
    finally { setBusy(false); onBusyChange(false); }
  }
  function print() {
    try { openBrowserReceiptPrint(); } catch { setError('Print is not available on this device.'); }
  }
  async function share() {
    setMessage(''); setError('');
    const text = receiptText(store.shopName, sale, refundStatus, outstanding);
    try {
      if (navigator.share) await navigator.share({ title: 'Demo receipt', text });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); setMessage('Receipt text copied.'); }
      else setError('Sharing and clipboard are not available on this device.');
    } catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) setError('Could not share or copy this receipt.'); }
  }
  return <>
    <div className="receipt receipt-print" data-paper-width={(store.printerSettings ?? DEFAULT_PRINTER_SETTINGS).paperWidth}><div className="receipt-check"><Check size={24}/></div><strong>{store.shopName}</strong><small>DEMO RECEIPT · {new Date(sale.createdAt).toLocaleString('en-LK')}</small><small>SALE {sale.id}</small>{sale.customerName && <small>DEMO CUSTOMER · {sale.customerName}</small>}{refundStatus && <p className="receipt-refunded">{refundStatus}</p>}{sale.creditDueDate && <p>Demo credit due {sale.creditDueDate} · Outstanding {formatMoney(outstanding)}</p>}<div className="receipt-lines">{sale.kind === 'manual' && <div><span>MANUAL BILL · {sale.manualDescription || 'No description'}<small className="receipt-item-discount">No product stock deducted</small></span><strong>{formatMoney(sale.manualAmount ?? 0)}</strong></div>}{sale.items.map((item, i) => <div key={i}><span>{item.quantity} × {item.name}{item.discountPerItem ? <small className="receipt-item-discount">{formatMoney(item.discountPerItem)} off each</small> : null}</span><strong>{formatMoney(item.quantity * (item.price - (item.discountPerItem ?? 0)))}</strong></div>)}{(sale.billDiscount ?? 0) > 0 && <div><span>Bill discount</span><strong>− {formatMoney(sale.billDiscount!)}</strong></div>}{(sale.taxRateBps ?? 0) > 0 && <div><span>Additional tax ({sale.taxRateBps! / 100}%)</span><strong>{formatMoney(sale.tax ?? 0)}</strong></div>}</div><div className="receipt-total"><span>Original total</span><strong>{formatMoney(sale.total)}</strong></div>{sale.payments ? sale.payments.map(p => <div className="receipt-payment" key={p.method}><span>{p.method} {p.tendered !== undefined && p.tendered !== p.amount ? `(received ${formatMoney(p.tendered)})` : ''}</span><strong>{formatMoney(p.amount)}</strong></div>) : <div className="receipt-payment"><span>Recorded method</span><strong>{sale.payment}</strong></div>}{(sale.change ?? 0) > 0 && <div className="receipt-payment"><span>Change returned</span><strong>{formatMoney(sale.change!)}</strong></div>}<p>Demo only. Payment is not processed or verified.</p></div>
    <div className="receipt-actions"><button type="button" className="secondary-button" onClick={print}><Printer size={15}/> Print / save PDF</button><button type="button" className="secondary-button" onClick={() => void share()}><Share2 size={15}/> Share / copy text</button></div>
    {sale.kind === 'manual' && <p className="inventory-hint">Manual-bill refunds are not supported in this demo. No stock was deducted.</p>}{sale.kind !== 'manual' && !fullyReturned && !returning && <div className="return-choices">{!refunds.length && <button className="text-link receipt-return" type="button" onClick={() => { setReturning('full'); setCashRefund('0'); setError(''); setMessage(''); setConfirmed(false); }}>Record full return and refund</button>}<button className="text-link receipt-return" type="button" onClick={() => { setReturning('partial'); setCashRefund('0'); setError(''); setMessage(''); setConfirmed(false); }}>Record partial return</button></div>}
    {returning === 'full' && <div className="form refund-form"><p className="inventory-hint">Return value {formatMoney(sale.total)}. {formatMoney(Math.min(outstanding, sale.total))} reduces unpaid credit first; up to {formatMoney(sale.total - Math.min(outstanding, sale.total))} is the paid portion. Nothing is actually refunded or verified.</p><label>Cash refund recorded (Rs.)<input inputMode="decimal" disabled={busy} value={cashRefund} onChange={e => { setCashRefund(e.target.value); setConfirmed(false); }}/></label><p className="inventory-hint">Enter the portion paid in cash (zero if none). If a register is open it is linked automatically; the remaining paid portion is not allocated to a method. No money is sent.</p><label>Reason for return<input disabled={busy} maxLength={120} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Customer return"/></label><label className="refund-confirm"><input disabled={busy} type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> I confirm all items are being returned to stock.</label><div className="receipt-actions"><button className="secondary-button" disabled={busy} onClick={() => setReturning(null)}>Cancel</button><button className="primary-button" disabled={busy || !confirmed || !reason.trim()} onClick={() => void submitRefund()}>Record full refund</button></div></div>}
    {returning === 'partial' && <div className="form refund-form"><p className="inventory-hint">Choose quantities and stock handling. The return value first reduces unpaid credit; the remainder is the paid portion. Discounts and tax are allocated proportionally. No payment is reversed.</p>{sale.items.map((line, index) => <div className="return-row" key={index}><strong>{line.name}</strong><small>{remaining[index]} of {line.quantity} available to return</small><label>Return quantity for {line.name}<input type="number" min="0" max={remaining[index]} step="1" disabled={busy || remaining[index] === 0} value={quantities[index]} onChange={e => { setQuantities(current => current.map((value, i) => i === index ? e.target.value : value)); setConfirmed(false); }}/></label><label className="refund-confirm"><input type="checkbox" disabled={busy || remaining[index] === 0} checked={restock[index]} onChange={e => { setRestock(current => current.map((value, i) => i === index ? e.target.checked : value)); setConfirmed(false); }}/> Return {line.name} to stock</label></div>)}{quoteError && <p className="form-error" role="alert">{quoteError}</p>}<p className="inventory-hint">Return value: {quoteAmount === null ? 'Choose quantities' : formatMoney(quoteAmount)}{quoteAmount !== null && ` · Credit reduction: ${formatMoney(Math.min(outstanding, quoteAmount))} · Paid portion: ${formatMoney(quoteAmount - Math.min(outstanding, quoteAmount))}`}</p><label>Cash refund recorded (Rs.)<input inputMode="decimal" disabled={busy} value={cashRefund} onChange={e => { setCashRefund(e.target.value); setConfirmed(false); }}/></label><p className="inventory-hint">Enter the portion paid in cash (zero if none). If a register is open it is linked automatically; the remaining paid portion is not allocated to a method. No money is sent.</p><label>Reason for return<input disabled={busy} maxLength={120} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Customer return"/></label><label className="refund-confirm"><input disabled={busy} type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> I confirm the quantities and stock choices.</label><div className="receipt-actions"><button className="secondary-button" disabled={busy} onClick={() => setReturning(null)}>Cancel</button><button className="primary-button" disabled={busy || !confirmed || !reason.trim() || !!quoteError || quoteAmount === null} onClick={() => void submitRefund()}>Record partial refund</button></div></div>}
    {refunds.map(refund => <p className="inventory-hint" key={refund.id}>Return {formatMoney(refund.amount)} · Credit reduced {formatMoney(refund.creditApplied ?? 0)} · Cash recorded {refund.cashAmount === undefined ? 'not specified' : formatMoney(refund.cashAmount)} · {refund.note} · {new Date(refund.createdAt).toLocaleString('en-LK')}. Demo record only; no payment was reversed.</p>)}
    {(saveError || error) && <p className="form-error" role="alert">{saveError || error}</p>}{message && <p className="inventory-success" role="status">{message}</p>}
    <button className="primary-button full" disabled={busy} onClick={onDone}>Done <Check size={17}/></button>
  </>;
}
