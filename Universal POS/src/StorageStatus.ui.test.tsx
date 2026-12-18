import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StorageStatus } from './StorageStatus';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
test('explains best-effort status, allows requesting persistence and keeps backup warning', async () => {
  const persist = vi.fn().mockResolvedValue(true);
  vi.stubGlobal('navigator', { storage: { persisted: vi.fn().mockResolvedValue(false), persist, estimate: vi.fn().mockResolvedValue({ usage: 1048576, quota: 10485760 }) } });
  render(<StorageStatus/>);
  expect(await screen.findByText(/best-effort/)).toBeTruthy();
  expect(await screen.findByText(/1.0 MB used of 10.0 MB/)).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Request persistent storage' }));
  expect(await screen.findByText(/persistent storage is granted/)).toBeTruthy();
  expect(screen.getByText(/does not protect against clearing data/)).toBeTruthy();
  expect(persist).toHaveBeenCalledTimes(1);
});
test('handles unsupported storage and rejected requests without claiming protection', async () => {
  vi.stubGlobal('navigator', {});
  const first = render(<StorageStatus/>);
  expect(await screen.findByText(/does not report persistent/)).toBeTruthy();
  first.unmount();
  vi.stubGlobal('navigator', { storage: { persisted: vi.fn().mockResolvedValue(false), persist: vi.fn().mockRejectedValue(new Error('Denied')) } });
  render(<StorageStatus/>);
  await userEvent.click(await screen.findByRole('button', { name: 'Request persistent storage' }));
  expect(await screen.findByText(/Could not check or request/)).toBeTruthy();
});
