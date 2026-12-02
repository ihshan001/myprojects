import type { Refund, ReturnItem, Sale } from './domain.ts';

/** Old records without items represent one complete, restocked return. */
export function returnedQuantities(sale: Sale, refunds: Refund[]): number[] {
  const counts = sale.items.map(() => 0);
  const own = refunds.filter(refund => refund.saleId === sale.id);
  for (const refund of own) {
    const items = refund.items ?? sale.items.map((item, saleItemIndex) => ({ saleItemIndex, quantity: item.quantity, restock: true }));
    if (!items.length || new Set(items.map(item => item.saleItemIndex)).size !== items.length) throw new Error('Invalid return records.');
    for (const item of items) {
      const line = sale.items[item.saleItemIndex];
      if (!Number.isSafeInteger(item.saleItemIndex) || !line || !Number.isSafeInteger(item.quantity) || item.quantity <= 0 || typeof item.restock !== 'boolean' || !Number.isSafeInteger(counts[item.saleItemIndex] + item.quantity) || counts[item.saleItemIndex] + item.quantity > line.quantity) throw new Error('Invalid return records.');
      counts[item.saleItemIndex] += item.quantity;
    }
  }
  return counts;
}
/** Allocate the final amount over line values, then over units, in deterministic cents.
 * Cumulative floor allocation makes all repeated partial refunds sum to the original total. */
export function quoteReturn(sale: Sale, previous: Refund[], items: ReturnItem[]): { amount: number; remaining: number[] } {
  const returned = returnedQuantities(sale, previous);
  if (!items.length || new Set(items.map(item => item.saleItemIndex)).size !== items.length) throw new Error('Choose one or more different items to return.');
  const weights = sale.items.map(item => BigInt(item.price - (item.discountPerItem ?? 0)) * BigInt(item.quantity));
  const sum = weights.reduce((a, b) => a + b, 0n);
  if (sum < 0n || !Number.isSafeInteger(sale.total) || sale.total < 0 || (sum === 0n && sale.total !== 0)) throw new Error('Invalid sale totals.');
  let prefix = 0n;
  const allocations = weights.map(weight => { if (weight < 0n) throw new Error('Invalid sale totals.'); const before = prefix; prefix += weight; return sum ? prefix * BigInt(sale.total) / sum - before * BigInt(sale.total) / sum : 0n; });
  let amount = 0n;
  for (const item of items) {
    const line = sale.items[item.saleItemIndex];
    if (!Number.isSafeInteger(item.saleItemIndex) || !line || !Number.isSafeInteger(item.quantity) || item.quantity <= 0 || item.quantity > line.quantity - returned[item.saleItemIndex] || typeof item.restock !== 'boolean') throw new Error('Check the return quantities and stock choice.');
    const before = BigInt(returned[item.saleItemIndex]); const after = before + BigInt(item.quantity); const qty = BigInt(line.quantity);
    amount += allocations[item.saleItemIndex] * after / qty - allocations[item.saleItemIndex] * before / qty;
    returned[item.saleItemIndex] += item.quantity;
  }
  return { amount: Number(amount), remaining: sale.items.map((line, i) => line.quantity - returned[i]) };
}
