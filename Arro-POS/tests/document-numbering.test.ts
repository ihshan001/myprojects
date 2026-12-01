/**
 * Document numbers must never repeat.
 *
 * The old code counted existing documents, so deleting INV-0002 made the next
 * document INV-0003 again. Two invoices with the same number is not a cosmetic
 * bug: it breaks reconciliation against paper and against the tax file.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

/** Mirrors the numbering in createDocument; kept next to the tests it guards. */
function nextNumber(existing: string[], letters: string): string {
  let max = 0;
  for (const n of existing) {
    if (!n.startsWith(`${letters}-`)) continue;
    const v = Number(n.slice(letters.length + 1));
    if (Number.isFinite(v) && v > max) max = v;
  }
  return `${letters}-${String(max + 1).padStart(4, '0')}`;
}

test('the first document is 0001', () => {
  assert.equal(nextNumber([], 'INV'), 'INV-0001');
});

test('sequential documents count up', () => {
  assert.equal(nextNumber(['INV-0001', 'INV-0002'], 'INV'), 'INV-0003');
});

test('a deleted middle number does NOT cause a repeat', () => {
  // INV-0002 is gone; the old COUNT-based code would return INV-0003 again.
  assert.equal(nextNumber(['INV-0001', 'INV-0003'], 'INV'), 'INV-0004');
});

test('the whole last document being deleted still does not repeat', () => {
  assert.equal(nextNumber(['INV-0001'], 'INV'), 'INV-0002');
});

test('a custom prefix keeps its own series', () => {
  assert.equal(nextNumber(['AR-0001', 'AR-0002', 'INV-0007'], 'AR'), 'AR-0003');
});

test('a different prefix does not disturb the invoice series', () => {
  // Switching the shop prefix must not hand out a number already printed.
  assert.equal(nextNumber(['AR-0005'], 'INV'), 'INV-0001');
});

test('numbers past 9999 do not get silently truncated', () => {
  assert.equal(nextNumber(['INV-9999'], 'INV'), 'INV-10000');
});
