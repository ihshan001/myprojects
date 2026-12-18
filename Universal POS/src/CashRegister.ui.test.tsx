import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDemo } from './domain';
import { CashRegister } from './CashRegister';

afterEach(cleanup);
test('failed register save preserves opening input for retry', async () => {
  const user = userEvent.setup(); const save = vi.fn().mockResolvedValue(false);
  render(<CashRegister store={createDemo(false)} save={save} saveError="" onBusyChange={() => {}}/>);
  await user.type(screen.getByLabelText('Opening cash (Rs.)'), '10000');
  await user.click(screen.getByRole('button', { name: 'Open register' }));
  expect(screen.getByRole('alert').textContent).toContain('Could not save');
  expect((screen.getByLabelText('Opening cash (Rs.)') as HTMLInputElement).value).toBe('10000');
  expect(save).toHaveBeenCalledTimes(1);
});
