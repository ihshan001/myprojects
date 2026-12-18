import { isToday, type Sale, type Product } from './domain.ts';

/** Gross quantities sold today, including items later returned. Names come from the sale snapshot. */
export function todaysProductSummary(sales: Sale[], now = new Date(), catalogue: Product[] = []) {
  const today = sales.filter(sale => isToday(sale.createdAt, now));
  const products = new Map<string, { id: string; name: string; quantity: number }>();
  for (const sale of today) for (const item of sale.items) {
    const existing = products.get(item.productId);
    if (existing) existing.quantity += item.quantity;
    else products.set(item.productId, { id: item.productId, name: catalogue.find(product => product.id === item.productId)?.name ?? item.name, quantity: item.quantity });
  }
  return { itemsSold: [...products.values()].reduce((sum, item) => sum + item.quantity, 0), topProducts: [...products.values()].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name)) };
}
