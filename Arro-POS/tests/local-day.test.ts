/**
 * A calendar day is a local thing.
 *
 * `new Date('2026-11-30')` is UTC midnight. In New York that is Nov 29 at
 * 19:00, so a day-closing window built from it covers the wrong day and the
 * expected cash figure belongs to yesterday. This test pins the behaviour.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLocalDay } from '../.test-build/lib/format.js';

test('parses the day as written, not as UTC', () => {
  const d = parseLocalDay('2026-11-30');
  assert.equal(d.getFullYear(), 2026);
  assert.equal(d.getMonth(), 10, 'November is month 10');
  assert.equal(d.getDate(), 30, 'must not slip to the 29th');
});

test('the first of a month stays the first', () => {
  const d = parseLocalDay('2026-12-01');
  assert.equal(d.getMonth(), 11);
  assert.equal(d.getDate(), 1);
});

test('a leap day is handled', () => {
  const d = parseLocalDay('2028-02-29');
  assert.equal(d.getMonth(), 1);
  assert.equal(d.getDate(), 29);
});

test('an ISO timestamp is accepted and truncated to its day', () => {
  const d = parseLocalDay('2026-11-30T23:45:00.000Z');
  assert.equal(d.getDate(), 30);
  assert.equal(d.getHours(), 0);
});

test('nonsense falls back without throwing', () => {
  assert.ok(parseLocalDay('not-a-day') instanceof Date);
});
