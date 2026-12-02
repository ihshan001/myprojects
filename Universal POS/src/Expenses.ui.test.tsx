import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDemo } from './domain';
import { Expenses } from './Expenses';

afterEach(cleanup);
test('failed expense save keeps details for retry', async () => {
  const user = userEvent.setup(); const save = vi.fn().mockResolvedValue(false);
  render(<Expenses store={createDemo(false)} save={save} saveError="" onBusyChange={() => {}}/>);
  await user.click(screen.getByRole('button', { name: 'Add expense' }));
  await user.type(screen.getByLabelText('Description'), 'Fictional rent');
  await user.type(screen.getByLabelText('Category'), 'Rent');
  await user.type(screen.getByLabelText('Amount (Rs.)'), '2000');
  await user.click(screen.getByRole('button', { name: 'Add expense' }));
  expect(screen.getByRole('alert').textContent).toContain('Could not save');
  expect((screen.getByLabelText('Description') as HTMLInputElement).value).toBe('Fictional rent');
  expect(save).toHaveBeenCalledTimes(1);
});

test('possible duplicates require renewed confirmation when matching fields change', async () => {
  const { addExpense } = await import('./expenses');
  const user = userEvent.setup(); const save = vi.fn().mockResolvedValue(true);
  const store = addExpense(createDemo(false), { description: 'Rent', category: 'Property', amount: 200000, date: '2026-01-01', method: 'Cash', note: '' });
  render(<Expenses store={store} save={save} saveError="" onBusyChange={() => {}}/>);
  await user.click(screen.getByRole('button', { name: 'Add expense' }));
  await user.type(screen.getByLabelText('Description'), 'Rent');
  await user.type(screen.getByLabelText('Category'), 'Property');
  await user.type(screen.getByLabelText('Amount (Rs.)'), '2000');
  await user.clear(screen.getByLabelText('Date')); await user.type(screen.getByLabelText('Date'), '2026-01-01');
  expect(screen.getByText('Possible duplicate expense')).toBeTruthy();
  const submit = screen.getByRole('button', { name: 'Add expense' }); expect(submit.hasAttribute('disabled')).toBe(true);
  const confirm = screen.getByRole('checkbox', { name: /reviewed the possible match/ }); await user.click(confirm);
  expect(submit.hasAttribute('disabled')).toBe(false);
  await user.clear(screen.getByLabelText('Amount (Rs.)')); await user.type(screen.getByLabelText('Amount (Rs.)'), '2001');
  await user.clear(screen.getByLabelText('Amount (Rs.)')); await user.type(screen.getByLabelText('Amount (Rs.)'), '2000');
  // Revisiting the same fingerprint requires a fresh confirmation, not a stale acknowledgement.
  expect(submit.hasAttribute('disabled')).toBe(true);
  await user.click(screen.getByRole('checkbox', { name: /reviewed the possible match/ })); await user.click(submit);
  expect(save).toHaveBeenCalledTimes(1);
});
