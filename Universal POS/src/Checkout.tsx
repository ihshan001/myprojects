import { useMemo, useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { PAYMENT_METHODS } from './workspaceSettings';
import { calculateCart, formatMoney, parseMoneyInput, type CartLine, type PaymentMethod, type Store, type Tender } from './domain';

type Props = { store: Store; cart: CartLine[]; error: string; busy: boolean; onComplete: (cart: CartLine[], tender: Tender[], billDiscount: number, taxRateBps: number, customerId?: string, creditDueDate?: string) => void };
type PaymentDraft = { method: PaymentMethod; amount: string };
const lineKey = (line: CartLine) => JSON.stringify([line.productId, line.variantId ?? null]);
const asInput = (cents: number) => (cents / 100).toFixed(2);
export function Checkout({ store, cart, error, busy, onComplete }: Props) {
  const methods = store.businessPreferences?.paymentMethods ?? PAYMENT_METHODS;
  const [discounts, setDiscounts] = useState<Record<string, string>>({});
  const [bill, setBill] = useState('');
  const [taxRate, setTaxRate] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [credit, setCredit] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [payments, setPayments] = useState<PaymentDraft[]>(() => {
    try { return [{ method: methods[0], amount: asInput(calculateCart(store, cart).total) }]; }
    catch { return [{ method: methods[0], amount: '' }]; }
  });
  const adjusted = useMemo(() => cart.map(line => ({ ...line, discountPerItem: discounts[lineKey(line)] ? parseMoneyInput(discounts[lineKey(line)]) : 0 })), [cart, discounts]);
  const billDiscount = bill ? parseMoneyInput(bill) : 0;
  const taxRateBps = taxRate ? parseMoneyInput(taxRate) : 0;
  let result: ReturnType<typeof calculateCart> | null = null;
  let calculationError = '';
  try { result = calculateCart(store, adjusted, billDiscount, taxRateBps); }
  catch (e) { calculationError = e instanceof Error ? e.message : 'Please check the sale.'; }
  const tender = payments.filter(p => p.amount !== '').map(p => ({ method: p.method, amount: parseMoneyInput(p.amount) }));
  const validAmounts = tender.every(p => Number.isSafeInteger(p.amount) && p.amount > 0);
  const received = validAmounts ? tender.reduce((sum, p) => sum + p.amount, 0) : 0;
  const cash = tender.filter(p => p.method === 'Cash').reduce((sum, p) => sum + p.amount, 0);
  const difference = result && validAmounts ? received - result.total : 0;
  const change = Math.max(0, difference);
  const due = Math.max(0, -difference);
  const duplicate = new Set(tender.map(p => p.method)).size !== tender.length;
  const paymentError = !validAmounts ? 'Enter valid payment amounts greater than zero.' : duplicate ? 'Use each payment method only once.' : change > cash ? 'Only cash can be returned as change.' : '';
  const setPayment = (index: number, patch: Partial<PaymentDraft>) => setPayments(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  return <div className="checkout-flow">
    <div className="checkout-total"><span>SALE TOTAL</span><strong>{result ? formatMoney(result.total) : '—'}</strong><small>{cart.reduce((n, line) => n + line.quantity, 0)} items in this sale</small></div>
    <label className="checkout-customer"><span>Demo customer <small>Optional · select a saved active customer</small></span><select disabled={busy} value={customerId} onChange={e => setCustomerId(e.target.value)}><option value="">No customer</option>{(store.customers ?? []).filter(c => !c.archived).map(c => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}</select></label>
    <label className="refund-confirm"><input type="checkbox" disabled={busy} checked={credit} onChange={e => setCredit(e.target.checked)}/> Record the unpaid balance as demo credit</label>{credit && <label className="tax-rate">Credit due date<input type="date" aria-label="Credit due date" disabled={busy} value={dueDate} onChange={e => setDueDate(e.target.value)}/></label>}
    <details className="discount-box"><summary>Apply discounts <span>OPTIONAL</span></summary><div className="discount-content">{cart.map((line, i) => <label key={lineKey(line)}><span>{result?.items[i]?.name ?? 'Item'}<small>Discount per item (Rs.)</small></span><input inputMode="decimal" placeholder="0.00" aria-label={`Discount per item for ${result?.items[i]?.name ?? 'item'}`} value={discounts[lineKey(line)] ?? ''} onChange={e => setDiscounts({ ...discounts, [lineKey(line)]: e.target.value })}/></label>)}<label><span>Bill discount<small>After item discounts (Rs.)</small></span><input inputMode="decimal" placeholder="0.00" aria-label="Bill discount" value={bill} onChange={e => setBill(e.target.value)}/></label></div></details>
    {result && <div className="checkout-breakdown"><div><span>Subtotal</span><strong>{formatMoney(result.subtotal)}</strong></div><div><span>Discounts</span><strong>− {formatMoney(result.itemDiscount + result.billDiscount)}</strong></div><div><span>Tax ({taxRateBps / 100}%)</span><strong>{formatMoney(result.tax)}</strong></div></div>}
    {store.businessPreferences?.taxEnabled !== false && <label className="tax-rate"><span>Additional tax rate (%) <small>Optional · applied after discounts</small></span><input inputMode="decimal" placeholder="0.00" aria-label="Additional tax rate (%)" value={taxRate} onChange={e => setTaxRate(e.target.value)}/></label>}
    {calculationError && <p className="form-error inventory-feedback" role="alert">{calculationError}</p>}
    <div className="payment-title"><div className="payment-label">PAYMENT RECEIVED</div>{result && methods.includes('Cash') && <button type="button" className="text-link" onClick={() => setPayments([{ method: 'Cash', amount: result!.total ? asInput(result!.total) : '' }])}>Exact cash</button>}</div>
    <div className="payment-drafts">{payments.map((p, index) => <div className="payment-draft" key={index}><label><span className="sr-only">Payment method {index + 1}</span><select value={p.method} onChange={e => setPayment(index, { method: e.target.value as PaymentMethod })}>{methods.map(method => <option key={method}>{method}</option>)}</select></label><label><span className="sr-only">Amount received for {p.method}</span><input inputMode="decimal" placeholder="Amount (Rs.)" value={p.amount} onChange={e => setPayment(index, { amount: e.target.value })}/></label>{payments.length > 1 && <button type="button" className="remove-payment" aria-label={`Remove payment ${index + 1}`} onClick={() => setPayments(rows => rows.filter((_, i) => i !== index))}><Trash2 size={16}/></button>}</div>)}</div>
    {payments.length < methods.length && <button className="add-payment" type="button" onClick={() => { const next = methods.find(m => !payments.some(p => p.method === m)); if (next) setPayments([...payments, { method: next, amount: '' }]); }}><Plus size={14}/> Add another payment method</button>}
    {result && validAmounts && <div className="payment-totals"><div><span>Amount received</span><strong>{formatMoney(received)}</strong></div><div><span>Balance to pay</span><strong>{formatMoney(due)}</strong></div><div><span>Cash change</span><strong>{formatMoney(change)}</strong></div></div>}
    {paymentError && <p className="form-error inventory-feedback" role="alert">{paymentError}</p>}
    <p className="payment-disclaimer">Demo only: methods are recorded, not processed or verified. Tax is a simple extra percentage, not tax-compliance advice. Credit and payments are fictional records. Returns first reduce unpaid credit; the rest is the paid portion.</p>{error && <p className="form-error inventory-feedback" role="alert">{error}</p>}<button className="primary-button full" disabled={busy || !result || !!paymentError || (credit ? !customerId || !dueDate || due <= 0 || change > 0 : due > 0)} onClick={() => onComplete(adjusted, tender, billDiscount, taxRateBps, customerId || undefined, credit ? dueDate : undefined)}>Complete demo sale <ArrowRight size={17}/></button>
  </div>;
}
