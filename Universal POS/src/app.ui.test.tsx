import 'fake-indexeddb/auto';
import { beforeAll, expect, test, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { webcrypto } from 'node:crypto';

beforeAll(async () => {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
  window.scrollTo = vi.fn();
  document.body.innerHTML = '<div id="root"></div>';
  await import('./main');
});

test('guest onboarding, unconfigured account, and a local demo sale', async () => {
  const user = userEvent.setup();
  await screen.findByText('Welcome to Universal POS');
  await user.click(screen.getByRole('button', { name: 'Google' }));
  const account = await screen.findByRole('dialog', { name: 'Google account' });
  await within(account).findByText(/not configured yet/i);
  await user.click(within(account).getByRole('button', { name: 'Close' }));
  await user.click(screen.getByRole('button', { name: 'Continue as guest' }));
  await user.click(screen.getByRole('button', { name: 'Clothing & fashion' }));
  await user.click(screen.getByRole('button', { name: /^Continue$/ }));
  await user.click(screen.getByRole('button', { name: /Start with an empty shop/ }));
  await user.click(screen.getByRole('button', { name: 'Open my demo shop' }));
  await screen.findByRole('heading', { name: /Good to see you/ });
  await user.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: 'Products' }));
  await user.click(screen.getByRole('button', { name: 'Add product' }));
  const dialog = screen.getByRole('dialog', { name: 'Add a product' });
  await user.type(within(dialog).getByLabelText('Product name'), 'Demo shirt');
  await user.type(within(dialog).getByLabelText('Selling price (Rs.)'), '2500');
  await user.type(within(dialog).getByLabelText('Opening stock'), '5');
  await user.click(within(dialog).getByRole('button', { name: /Add to products/ }));
  await screen.findByText('Demo shirt');
  await user.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: 'Sell' }));
  await user.click(screen.getByRole('button', { name: /Demo shirt/ }));
  await user.click(screen.getByRole('button', { name: /Continue to payment/ }));
  await user.click(screen.getByRole('button', { name: /Complete demo sale/ }));
  await screen.findByRole('dialog', { name: 'Sale complete' });
  await user.click(screen.getByRole('button', { name: 'Done' }));
  await user.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: 'Products' }));
  await waitFor(() => expect(document.querySelector('.product-stock')?.textContent).toContain('4'));
});
