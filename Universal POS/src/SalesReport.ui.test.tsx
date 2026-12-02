import { afterEach, expect, test } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { completeSale, createDemo, partialRefundSale } from './domain';
import { SalesReport } from './SalesReport';

afterEach(cleanup);

test('sales summary labels discounted, taxed sales separately from refunds and discount reference', () => {
  let store = createDemo();
  store = completeSale(store, [{ productId: store.products[0].id, quantity: 2, discountPerItem: 10000 }], 'Cash', new Date(), 30000, 1000);
  store = partialRefundSale(store, store.sales[0].id, [{ saleItemIndex: 0, quantity: 1, restock: false }], 'Demo');
  const { container } = render(<SalesReport sales={store.sales} refunds={store.refunds!}/>);
  const row = (label: string) => screen.getByText(label).closest('.report-line')! as HTMLElement;
  expect(within(row('Sales after discounts, incl. tax')).getByText('Rs. 4,950.00')).toBeTruthy();
  expect(within(row('Discounts given')).getByText('Rs. 500.00')).toBeTruthy();
  expect(within(row('Return value recorded')).getByText(/2,475.00/)).toBeTruthy();
  expect(container.querySelector('.report-highlight')?.textContent).toContain('Rs. 2,475.00');
  expect(screen.getByText(/not deducted again/)).toBeTruthy();
});

test('expense reporting is separate from sales revenue and uses expense date', async () => {
  const { addExpense } = await import('./expenses');
  const store = addExpense(createDemo(false), { description: 'Demo rent', category: 'Rent', amount: 200000, date: new Date().toLocaleDateString('en-CA'), method: 'Cash', note: '' });
  const { unmount } = render(<SalesReport sales={[]} refunds={[]} expenses={store.expenses}/>);
  const row = screen.getByText('Demo expenses in period').closest('.report-line')! as HTMLElement;
  expect(within(row).getByText('Rs. 2,000.00')).toBeTruthy();
  expect(screen.getByText(/not a profit calculation/)).toBeTruthy();
  unmount();
});

test('expense reversal is reported in its own period instead of rewriting the earlier period', async () => {
  const { addExpense, reverseExpense } = await import('./expenses');
  let store = addExpense(createDemo(false), { description: 'Demo correction', category: 'Rent', amount: 10000, date: '2026-01-01', method: 'Card', note: '' });
  store = reverseExpense(store, store.expenses![0].id, '2026-02-01', 'Incorrect');
  const { fireEvent } = await import('@testing-library/react');
  render(<SalesReport sales={[]} refunds={[]} expenses={store.expenses}/>);
  const from = screen.getByLabelText('From'), to = screen.getByLabelText('To');
  fireEvent.change(from, { target: { value: '2026-01-01' } }); fireEvent.change(to, { target: { value: '2026-01-31' } });
  let row = screen.getByText('Demo expenses in period').closest('.report-line')! as HTMLElement;
  expect(within(row).getByText('Rs. 100.00')).toBeTruthy();
  fireEvent.change(from, { target: { value: '2026-02-01' } }); fireEvent.change(to, { target: { value: '2026-02-28' } });
  row = screen.getByText('Demo expenses in period').closest('.report-line')! as HTMLElement;
  expect(within(row).getByText('Rs. -100.00')).toBeTruthy();
});
