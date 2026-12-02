import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createDemo } from './domain';
import { Customers } from './Customers';

afterEach(cleanup);
test('failed customer save keeps entered fields for retry', async () => {
  const user = userEvent.setup();
  const save = vi.fn().mockResolvedValue(false);
  render(<Customers store={createDemo(false)} save={save} saveError="" onBusyChange={() => {}}/>);
  await user.click(screen.getByRole('button', { name: 'Add customer' }));
  await user.type(screen.getByLabelText('Customer name'), 'Fictional Name');
  await user.type(screen.getByLabelText(/Phone/), '000');
  await user.click(screen.getByRole('button', { name: 'Add customer' }));
  expect(screen.getByRole('alert').textContent).toContain('Could not save');
  expect((screen.getByLabelText('Customer name') as HTMLInputElement).value).toBe('Fictional Name');
  expect(save).toHaveBeenCalledTimes(1);
});
