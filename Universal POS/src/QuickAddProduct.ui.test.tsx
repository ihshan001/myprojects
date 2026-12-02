import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDemo } from './domain';
import { QuickAddProduct } from './QuickAddProduct';

afterEach(cleanup);
test('a failed quick-add save keeps the form and never adds an item to the basket', async () => {
  const user = userEvent.setup(); const save = vi.fn().mockResolvedValue(false); const added = vi.fn();
  render(<QuickAddProduct store={createDemo(false)} save={save} saveError="" initialBarcode="0001" onBusyChange={() => {}} onAdded={added}/>);
  await user.type(screen.getByLabelText('Product name'), 'Belt'); await user.type(screen.getByLabelText('Selling price (Rs.)'), '1200');
  await user.click(screen.getByRole('button', { name: 'Save product & add to sale' }));
  expect(screen.getByRole('alert').textContent).toContain('not added to the basket');
  expect((screen.getByLabelText('Product name') as HTMLInputElement).value).toBe('Belt'); expect((screen.getByLabelText(/Barcode/) as HTMLInputElement).value).toBe('0001');
  expect(added).not.toHaveBeenCalled(); expect(save).toHaveBeenCalledTimes(1);
});
