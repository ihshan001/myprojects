import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mocks = vi.hoisted(() => ({ platform: 'web', initialize: vi.fn(), renderButton: vi.fn(), disableAutoSelect: vi.fn(), verify: vi.fn(async () => ({ subject: 'test', expiresAt: Date.now() + 60_000 })) }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => mocks.platform } }));
vi.mock('./googleIdentity', () => ({ loadGoogleIdentity: async () => ({ initialize: mocks.initialize, renderButton: mocks.renderButton, disableAutoSelect: mocks.disableAutoSelect }) }));
vi.mock('./verify', () => ({ verifyGoogleCredential: mocks.verify }));
import { GoogleAccount } from './GoogleAccount';
import { clearSession } from './session';
afterEach(() => { cleanup(); clearSession(); vi.unstubAllEnvs(); mocks.platform = 'web'; vi.clearAllMocks(); });

test('web identity uses a fresh nonce and remains separate from the demo', async () => {
  vi.stubEnv('VITE_GOOGLE_WEB_CLIENT_ID', '123456-test.apps.googleusercontent.com');
  render(<GoogleAccount/>);
  await waitFor(() => expect(mocks.initialize).toHaveBeenCalled());
  const config = mocks.initialize.mock.calls[0][0] as { client_id: string; nonce: string; callback: (result: { credential: string }) => void; auto_select: boolean };
  expect(config.client_id).toBe('123456-test.apps.googleusercontent.com');
  expect(config.nonce).toMatch(/^[0-9a-f]{64}$/);
  expect(config.auto_select).toBe(false);
  expect(mocks.renderButton).toHaveBeenCalled();
  config.callback({ credential: 'fake-token' });
  await screen.findByText('Google identity verified');
  expect(mocks.verify).toHaveBeenCalledWith('fake-token', config.client_id, config.nonce);
  expect(screen.getByText(/registered business workspace and cloud backup are not available yet/)).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Clear this identity' }));
  await screen.findByText('Your account, coming together');
});

test('Android does not use the untested web sign-in flow', () => {
  mocks.platform = 'android';
  vi.stubEnv('VITE_GOOGLE_WEB_CLIENT_ID', '123456-test.apps.googleusercontent.com');
  render(<GoogleAccount/>);
  expect(screen.getByText(/Android Google sign-in is not configured or tested yet/)).toBeTruthy();
  expect(mocks.initialize).not.toHaveBeenCalled();
});
