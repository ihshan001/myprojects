/**
 * ESC/POS byte sequences.
 *
 * These tests exist because thermal printing fails at the counter, not in the
 * editor: a wrong control byte prints a page of garbage or nothing, and you
 * discover it with a customer waiting. The commands are checked against the
 * published values, and the text handling is checked against the characters a
 * Sri Lankan shop actually types.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { base64FromBytes, buildReceipt, EscPosBuilder, toAscii, CHARS_58MM, CHARS_80MM } from '../.test-build/lib/escpos.js';

const bytes = (u: Uint8Array) => [...u];
const asText = (u: Uint8Array) => bytes(u).map((b) => String.fromCharCode(b)).join('');

test('init sends ESC @', () => {
  assert.deepEqual(bytes(new EscPosBuilder().init().build()), [0x1b, 0x40]);
});

test('alignment uses ESC a with 0, 1, 2', () => {
  assert.deepEqual(bytes(new EscPosBuilder().align('left').build()), [0x1b, 0x61, 0]);
  assert.deepEqual(bytes(new EscPosBuilder().align('center').build()), [0x1b, 0x61, 1]);
  assert.deepEqual(bytes(new EscPosBuilder().align('right').build()), [0x1b, 0x61, 2]);
});

test('bold is ESC E 1 and off is ESC E 0', () => {
  assert.deepEqual(bytes(new EscPosBuilder().bold(true).build()), [0x1b, 0x45, 1]);
  assert.deepEqual(bytes(new EscPosBuilder().bold(false).build()), [0x1b, 0x45, 0]);
});

test('size uses GS ! with the right nibble value', () => {
  assert.deepEqual(bytes(new EscPosBuilder().size(3).build()), [0x1d, 0x21, 3]);
});

test('cut is GS V A 3, a partial cut that does not jam', () => {
  assert.deepEqual(bytes(new EscPosBuilder().cut().build()), [0x1d, 0x56, 0x41, 3]);
});

test('a line ends with a newline, not a carriage return', () => {
  assert.deepEqual(bytes(new EscPosBuilder().line('hi').build()), [0x68, 0x69, 0x0a]);
});

test('the rupee sign becomes Rs, because CP437 cannot carry it', () => {
  // This is the difference between "Rs 250.00" and "? 250.00" on a real till.
  assert.equal(toAscii('Rs 250'), 'Rs 250');
  assert.equal(toAscii('රු 250'), 'Rs 250');
  assert.equal(toAscii('₹250'), 'Rs250');
  assert.equal(toAscii('ரூ'), 'Rs');
});

test('typographic punctuation is downgraded to ASCII', () => {
  assert.equal(toAscii('Nimal’s Store'), "Nimal's Store");
  assert.equal(toAscii('Rice – 5kg'), 'Rice - 5kg');
  assert.equal(toAscii('“fresh”'), '"fresh"');
});

test('a Sinhala-only name degrades to ? rather than printing nothing', () => {
  // My first version dropped every Sinhala code point, which left a blank
  // product line - a receipt that does not say what was sold. One readable
  // marker is the better failure.
  const out = toAscii('සහල්');
  assert.equal(out, '?');
  for (const ch of out) assert.ok(ch.charCodeAt(0) < 128);
});

test('a mixed name keeps its Latin part and marks the rest', () => {
  assert.equal(toAscii('Rice සහල් 5kg'), 'Rice ? 5kg');
});

test('combining marks are dropped rather than printed as ?', () => {
  // Sinhala vowel signs arrive as separate code points; printing them as a row
  // of question marks would be worse than omitting them.
  assert.equal(toAscii('a\u0DCF'), 'a');
});

test('every byte produced is at most 0xFF', () => {
  const u = new EscPosBuilder().line('Nimal’s Café — රු 250').build();
  for (const b of bytes(u)) assert.ok(b >= 0 && b <= 255, `byte ${b} out of range`);
});

test('pair() pads to exactly the paper width', () => {
  const line = asText(new EscPosBuilder('58').pair('Rice', 'Rs 250.00').build());
  const body = line.replace(/\n$/, '');
  assert.equal(body.length, CHARS_58MM);
});

test('pair() still fits when the label is transliterated longer', () => {
  // 'රු' is one character on screen but becomes two ('Rs') on paper; padding
  // computed from the original length would overflow the line.
  const line = asText(new EscPosBuilder('58').pair('රු', 'Rs 1').build()).replace(/\n$/, '');
  assert.equal(line.length, CHARS_58MM);
});

test('80mm paper gives 48 columns and 58mm gives 32', () => {
  assert.equal(new EscPosBuilder('58').columns, CHARS_58MM);
  assert.equal(new EscPosBuilder('80').columns, CHARS_80MM);
  assert.equal(asText(new EscPosBuilder('80').divider().build()).replace(/\n$/, '').length, 48);
});

test('a receipt starts with init and ends with a cut', () => {
  const u = buildReceipt({
    shopName: 'Nimal Stores', number: 'INV-0001', dateText: '2026-11-30',
    lines: [{ name: 'Rice 5kg', qty: 2, amountMinor: 50000 }],
    subtotalMinor: 50000, totalMinor: 50000, currency: 'LKR',
  });
  const b = bytes(u);
  assert.deepEqual(b.slice(0, 2), [0x1b, 0x40], 'must reset the printer first');
  assert.deepEqual(b.slice(-4), [0x1d, 0x56, 0x41, 3], 'must cut the paper last');
});

test('a receipt prints the total and the balance due', () => {
  const t = asText(buildReceipt({
    shopName: 'Shop', number: 'INV-0002', dateText: '2026-11-30',
    lines: [{ name: 'Tea', qty: 1, amountMinor: 30000 }],
    subtotalMinor: 30000, totalMinor: 30000, paidMinor: 10000, dueMinor: 20000, currency: 'LKR',
  }));
  assert.match(t, /TOTAL/);
  assert.match(t, /LKR 300\.00/);
  assert.match(t, /Balance due/);
  assert.match(t, /LKR 200\.00/);
});

test('a long item name wraps instead of losing the price', () => {
  const t = asText(buildReceipt({
    shopName: 'Shop', number: 'INV-0003', dateText: '2026-11-30',
    lines: [{ name: 'Extra long product name that cannot fit on one line at all', qty: 1, amountMinor: 123400 }],
    subtotalMinor: 123400, totalMinor: 123400, currency: 'LKR',
  }, '58'));
  assert.match(t, /Extra long product name/);
  assert.match(t, /LKR 1234\.00/, 'the price must survive the wrap');
});

test('no line of a 58mm receipt exceeds 32 columns except a wrapped name', () => {
  const t = asText(buildReceipt({
    shopName: 'Nimal Stores', number: 'INV-0004', dateText: '2026-11-30',
    lines: [{ name: 'Rice', qty: 2, amountMinor: 50000 }],
    subtotalMinor: 50000, vatMinor: 7634, totalMinor: 57634, currency: 'LKR',
    footer: 'Thank you, come again',
  }, '58'));
  // ESC/POS commands are invisible to the paper but occupy bytes: ESC @ is 2,
  // ESC a n is 3, GS ! n is 3, GS V A 3 is 4. Strip them before measuring or
  // the check fails on a line that prints perfectly.
  const strip = (s: string) => s
    .replace(/\x1b@/g, '')
    .replace(/\x1b[\x61\x45\x64\x74]./g, '')
    .replace(/\x1d[\x21\x56].{1,2}/g, '');
  for (const raw of t.split('\n')) {
    const visible = strip(raw);
    assert.ok(visible.length <= 32, `line too wide (${visible.length}): ${JSON.stringify(visible)}`);
  }
});

/* Base64 is hand-written because React Native has no Buffer and node has no
   btoa. Getting it wrong corrupts every receipt, so it is checked against
   node's own encoder. */

test('base64 matches the reference implementation for every length class', () => {
  for (let n = 0; n <= 40; n += 1) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 0xff);
    const expected = Buffer.from(bytes).toString('base64');
    assert.equal(base64FromBytes(bytes), expected, `length ${n} mismatched`);
  }
});

test('base64 padding is correct for the three cases', () => {
  assert.equal(base64FromBytes(Uint8Array.from([1, 2, 3])), 'AQID');
  assert.equal(base64FromBytes(Uint8Array.from([1, 2])), 'AQI=');
  assert.equal(base64FromBytes(Uint8Array.from([1])), 'AQ==');
  assert.equal(base64FromBytes(new Uint8Array(0)), '');
});

test('base64 handles the ESC @ bytes a printer receives first', () => {
  assert.equal(base64FromBytes(Uint8Array.from([0x1b, 0x40])), Buffer.from([0x1b, 0x40]).toString('base64'));
});
