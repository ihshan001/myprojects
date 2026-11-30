import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAction } from '../.test-build/lib/runAction.js';

test('success clears busy and reports no error', async () => {
  const states: boolean[] = [];
  let shown: string | null = 'stale';
  const r = await runAction(async () => {}, { setBusy: (v) => states.push(v), onError: (m) => { shown = m; } });
  assert.deepEqual(states, [true, false]);
  assert.equal(shown, 'stale', 'a success must not touch the error slot');
  assert.deepEqual(r, { ok: true, error: null });
});

test('a throw still clears busy and surfaces the message', async () => {
  const states: boolean[] = [];
  let shown: string | null = null;
  const r = await runAction(async () => { throw new Error('disk is full'); }, {
    setBusy: (v) => states.push(v),
    onError: (m) => { shown = m; },
  });
  assert.deepEqual(states, [true, false], 'busy must clear even on failure');
  assert.equal(shown, 'disk is full');
  assert.deepEqual(r, { ok: false, error: 'disk is full' });
});

test('non-Error throws are turned into a readable message', async () => {
  // SQLite rejects with plain objects/strings on some platforms.
  let shown = '';
  await runAction(async () => { throw 'constraint failed'; }, { onError: (m) => { shown = m; } });
  assert.equal(shown, 'constraint failed');

  let fallback = '';
  await runAction(async () => { throw { code: 19 }; }, { onError: (m) => { fallback = m; }, fallback: 'Could not save' });
  assert.equal(fallback, 'Could not save');
});

test('detail is returned so a caller can branch on it', async () => {
  const r = await runAction(async () => { throw new Error('unique constraint: barcode'); });
  assert.equal(r.ok, false);
  assert.match(r.error ?? '', /unique constraint/);
});
