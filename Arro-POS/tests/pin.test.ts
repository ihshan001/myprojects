/** App-lock PIN hashing: a PIN must never round-trip in plain text. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPin, verifyPin } from '../.test-build/lib/pin.js';

test('a hashed PIN does not contain the PIN and verifies correctly', async () => {
  const stored = await hashPin('4821');
  assert.ok(!stored.includes('4821'), 'plain PIN must not be recoverable from the setting');
  assert.equal(await verifyPin('4821', stored), true);
  assert.equal(await verifyPin('4822', stored), false);
});

test('the same PIN hashes differently each time (per-PIN salt)', async () => {
  const a = await hashPin('1111');
  const b = await hashPin('1111');
  assert.notEqual(a, b);
  assert.equal(await verifyPin('1111', a), true);
  assert.equal(await verifyPin('1111', b), true);
});

test('malformed or missing stored values never authenticate', async () => {
  assert.equal(await verifyPin('1234', null), false);
  assert.equal(await verifyPin('1234', ''), false);
  assert.equal(await verifyPin('1234', 'no-colon'), false);
  assert.equal(await verifyPin('1234', ':deadbeef'), false);
});
