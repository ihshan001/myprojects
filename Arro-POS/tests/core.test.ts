/**
 * Core test suite — money, cart totals, returns and receipt rendering.
 *
 * Run with:  npm test    (tsc -p tsconfig.test.json → node --test tests/)
 *
 * These are the rules that must never regress: integer minor-unit money,
 * half-up rounding, VAT in basis points, proportional bill discounts, and
 * receipts whose parts always sum to the printed total.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CURRENCIES, currencyMeta, formatMoney, formatRate, lineAmount, parseMoney,
  percentOf, roundHalfUp, vatForAmount,
} from '../.test-build/core/money.js';
import {
  computeCart, discountFromPercent, remainingDue, roundCash, roundCashUp,
} from '../.test-build/core/cart.js';
import { renderReceiptHtml, renderReceiptText } from '../.test-build/core/receipt.js';
import type { CartLine } from '../.test-build/core/cart.js';
import type { Business, Sale } from '../.test-build/core/types.js';
import type { ReceiptLabels } from '../.test-build/core/receipt.js';

// ---------------------------------------------------------------------------
// money
// ---------------------------------------------------------------------------

test('parseMoney accepts messy human input and returns exact minor units', () => {
  assert.equal(parseMoney('1,365.50'), 136550);
  assert.equal(parseMoney(' 45 '), 4500);
  assert.equal(parseMoney('Rs 99.99'), 9999);
  assert.equal(parseMoney('0.005'), 1, 'rounds half up');
  assert.equal(parseMoney('-12.34'), -1234);
  assert.equal(parseMoney(''), 0);
  assert.equal(parseMoney('abc'), 0);
  assert.equal(parseMoney(null), 0);
  assert.equal(parseMoney(12.345), 1235);
});

test('roundHalfUp is half-away-from-zero, never banker rounding', () => {
  assert.equal(roundHalfUp(2.5), 3);
  assert.equal(roundHalfUp(-2.5), -3);
  assert.equal(roundHalfUp(2.4), 2);
});

test('lineAmount multiplies price by thousandths of a unit exactly', () => {
  assert.equal(lineAmount(25_000, 1000), 25_000);
  assert.equal(lineAmount(25_000, 500), 12_500);
  assert.equal(lineAmount(33_333, 333), 11_100); // 33,333 × 0.333 = 11,099.889
  assert.equal(lineAmount(19_999, 2500), 49_998);
});

test('percentOf and VAT respect basis points without floats in the result', () => {
  assert.equal(percentOf(1_000_000, 1800), 180_000);
  assert.equal(percentOf(333, 1800), 60); // 59.94 → 60
  const incl = vatForAmount(118_000, 1800, true);
  assert.equal(incl.taxableMinor, 100_000);
  assert.equal(incl.taxMinor, 18_000);
  const excl = vatForAmount(100_000, 1800, false);
  assert.equal(excl.taxableMinor, 100_000);
  assert.equal(excl.taxMinor, 18_000);
});

test('formatMoney renders LKR as Rs and honours zero-decimal currencies', () => {
  assert.match(formatMoney(136_550, 'LKR'), /Rs/);
  assert.match(formatMoney(136_550, 'LKR'), /1,365\.50/);
  assert.equal(currencyMeta('LKR').decimals, 2);
  assert.ok(CURRENCIES.USD);
  assert.match(formatMoney(1500, 'JPY'), /1,500/);
});

test('formatRate prints a basis-point rate as a plain percentage number', () => {
  // Callers append the % sign, so the locale can place it where it belongs.
  assert.equal(formatRate(1800), '18');
  assert.equal(formatRate(750), '7.5');
  assert.equal(formatRate(0), '0');
  assert.equal(formatRate(1750), '17.5');
});

// ---------------------------------------------------------------------------
// cart totals
// ---------------------------------------------------------------------------

const cartLine = (over: Partial<CartLine> = {}): CartLine => ({
  key: Math.random().toString(36).slice(2),
  name: 'Ceylon Tea 100g',
  unit: 'pcs',
  qtyMilli: 1000,
  unitPriceMinor: 45_000,
  costMinor: 30_000,
  discountMinor: 0,
  vatRateBp: 1800,
  vatMode: 'inclusive',
  ...over,
});

test('computeCart with a single inclusive-VAT line backs the tax out of the price', () => {
  const totals = computeCart({ lines: [cartLine()] });
  assert.equal(totals.subtotalMinor, 45_000);
  assert.equal(totals.totalMinor, 45_000);
  assert.equal(totals.vatMinor, 6_864); // 45,000 − 45,000/1.18
  assert.equal(totals.taxableMinor, 38_136);
});

test('computeCart adds VAT on top for exclusive mode', () => {
  const totals = computeCart({ lines: [cartLine({ vatMode: 'exclusive', unitPriceMinor: 100_000 })] });
  assert.equal(totals.subtotalMinor, 100_000);
  assert.equal(totals.vatMinor, 18_000);
  assert.equal(totals.totalMinor, 118_000);
});

test('a bill discount is spread proportionally so line VAT stays correct', () => {
  const lines = [
    cartLine({ key: 'a', unitPriceMinor: 100_000 }),
    cartLine({ key: 'b', unitPriceMinor: 300_000 }),
  ];
  const plain = computeCart({ lines });
  const discounted = computeCart({ lines, billDiscountMinor: 40_000 });
  assert.equal(plain.totalMinor, 400_000);
  assert.equal(discounted.totalMinor, 360_000);
  assert.equal(discounted.discountMinor, 40_000);
  // 40,000 split 1:3 → 10,000 / 30,000
  assert.equal(discounted.computed[0].discountMinor, 10_000);
  assert.equal(discounted.computed[1].discountMinor, 30_000);
  assert.equal(discounted.computed.reduce((n, c) => n + c.discountMinor, 0), 40_000);
  assert.equal(discounted.computed.reduce((n, c) => n + c.totalMinor, 0), discounted.totalMinor);
});

test('proportional split absorbs rounding drift in the last line', () => {
  const lines = [
    cartLine({ key: 'a', unitPriceMinor: 10_001 }),
    cartLine({ key: 'b', unitPriceMinor: 10_001 }),
    cartLine({ key: 'c', unitPriceMinor: 10_001 }),
  ];
  const totals = computeCart({ lines, billDiscountMinor: 100 });
  assert.equal(totals.computed.reduce((n, c) => n + c.discountMinor, 0), 100);
});

test('quantity thousandths and per-line discounts are exact', () => {
  const totals = computeCart({ lines: [cartLine({ qtyMilli: 2500, unitPriceMinor: 19_999, discountMinor: 5_000 })] });
  // 19,999 × 2.5 = 49,997.5 → 49,998 ; less 5,000 line discount
  assert.equal(totals.totalMinor, 44_998);
  assert.equal(totals.lineDiscountMinor, 5_000);
});

test('a line discount can never exceed the line value', () => {
  const totals = computeCart({ lines: [cartLine({ unitPriceMinor: 1_000, discountMinor: 9_999 })] });
  assert.equal(totals.lineDiscountMinor, 1_000);
  assert.equal(totals.totalMinor, 0);
});

test('empty cart totals are all zero and never NaN', () => {
  const totals = computeCart({ lines: [], billDiscountMinor: 5_000 });
  assert.equal(totals.totalMinor, 0);
  assert.equal(totals.vatMinor, 0);
  assert.equal(totals.costMinor, 0);
  assert.equal(totals.computed.length, 0);
});

test('extra charges are added on top and VATed only when a rate is set', () => {
  const plain = computeCart({ lines: [cartLine({ unitPriceMinor: 100_000 })], chargeMinor: 20_000 });
  assert.equal(plain.totalMinor, 120_000);
  assert.equal(plain.vatMinor, 15_254); // 18% inside the 100,000 line only
  const taxed = computeCart({ lines: [cartLine({ unitPriceMinor: 100_000, vatRateBp: 0 })], chargeMinor: 20_000, chargeVatRateBp: 1800 });
  assert.equal(taxed.totalMinor, 123_600);
  assert.equal(taxed.vatMinor, 3_600);
});

test('cost is what the goods cost, independent of discounts', () => {
  const totals = computeCart({ lines: [cartLine({ qtyMilli: 2000, costMinor: 30_000 })], billDiscountMinor: 10_000 });
  assert.equal(totals.costMinor, 60_000);
});

test('discountFromPercent rounds to the cent', () => {
  assert.equal(discountFromPercent(100_000, 10), 10_000);
  assert.equal(discountFromPercent(33_333, 7.5), 2_500);
});

test('roundCashUp always yields a tender amount at or above the total', () => {
  // 1,012 -> next Rs 5 is 1,500 (never below the bill, so no phantom credit).
  assert.equal(roundCashUp(1_012, 500), 1_500);
  assert.equal(roundCashUp(1_000, 500), 1_000);
  assert.equal(roundCashUp(1_001, 500), 1_500);
  // Guard rails: a non-positive step or total must not distort the bill.
  assert.equal(roundCashUp(1_234, 0), 1_234);
  assert.equal(roundCashUp(0, 500), 0);
});

test('roundCash returns only the adjustment to the nearest cash step', () => {
  assert.equal(roundCash(1_012, 500), -12);
  assert.equal(roundCash(12_340, 500), 160);
  assert.equal(roundCash(10_000, 500), 0);
  assert.equal(roundCash(10_000, 0), 0);
});

test('remainingDue is what the customer still owes after split payments', () => {
  assert.equal(remainingDue(10_000, []), 10_000);
  assert.equal(remainingDue(10_000, [3_000]), 7_000);
  assert.equal(remainingDue(10_000, [3_000, 7_000]), 0);
  assert.equal(remainingDue(10_000, [3_000, 9_000]), -2_000);
});

// ---------------------------------------------------------------------------
// receipts
// ---------------------------------------------------------------------------

const business: Business = {
  id: 'b1',
  name: 'Arro Grocers',
  address: 'Main Street, Kalmunai',
  phone: '+94 77 000 0000',
  tin: '123456789',
  currency: 'LKR',
  defaultVatRateBp: 1800,
  vatMode: 'inclusive',
  receiptFooter: 'No refunds after 7 days',
  billPrefix: 'AR',
  billNextNumber: 8,
  lowStockDefault: 5,
  language: 'en',
  receiptWidth: '58',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const sale: Sale = {
  id: 's1',
  number: 'AR-0007',
  businessId: 'b1',
  customerName: '<script>alert(1)</script>',
  status: 'credit',
  subtotalMinor: 175_000,
  discountMinor: 0,
  chargeMinor: 0,
  vatMinor: 13_728,
  totalMinor: 175_000,
  paidMinor: 100_000,
  dueMinor: 75_000,
  costMinor: 100_000,
  staffName: 'Owner',
  createdAt: '2026-11-30T09:15:00.000Z',
  updatedAt: '2026-11-30T09:15:00.000Z',
  items: [
    {
      id: 'i1', saleId: 's1', nameSnapshot: 'Ceylon Tea 100g', unit: 'pcs',
      qtyMilli: 2000, unitPriceMinor: 45_000, discountMinor: 0, vatRateBp: 1800,
      vatMode: 'inclusive', lineTotalMinor: 90_000, vatMinor: 13_728, sortOrder: 0,
    },
    {
      id: 'i2', saleId: 's1', nameSnapshot: 'Kithul Treacle 500ml', unit: 'pcs',
      qtyMilli: 1000, unitPriceMinor: 85_000, discountMinor: 0, vatRateBp: 0,
      vatMode: 'inclusive', lineTotalMinor: 85_000, vatMinor: 0, sortOrder: 1,
    },
  ],
  payments: [
    { id: 'p1', saleId: 's1', method: 'cash', amountMinor: 100_000, receivedAt: '2026-11-30T09:15:00.000Z' },
    { id: 'p2', saleId: 's1', method: 'credit', amountMinor: 75_000, receivedAt: '2026-11-30T09:15:00.000Z' },
  ],
};

const labels: ReceiptLabels = {
  bill: 'Bill', date: 'Date', cashier: 'Cashier', customer: 'Customer',
  item: 'Item', qty: 'Qty', rate: 'Rate', amount: 'Amount',
  subtotal: 'Subtotal', discount: 'Discount', vat: 'VAT', total: 'Total',
  paid: 'Paid', due: 'Balance due', change: 'Change', thankYou: 'Thank you!',
  tin: 'TIN', vatNo: 'VAT No', phone: 'Tel', invoice: 'Invoice',
  estimate: 'Estimate', walkIn: 'Walk-in', credit: 'Credit',
};

test('receipt HTML is a complete document with shop, items, TIN and footer', () => {
  const html = renderReceiptHtml({ business, sale, labels, width: '58' });
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<\/html>/i);
  assert.match(html, /Arro Grocers/);
  assert.match(html, /AR-0007/);
  assert.match(html, /Ceylon Tea 100g/);
  // Thermal receipts drop thousands separators: the columns are only 32 chars wide.
  assert.match(html, /1750\.00/);
  assert.match(html, /123456789/);
  assert.match(html, /No refunds after 7 days/);
  assert.match(html, /@page/);
  assert.match(html, /58mm/);
});

test('80mm and A4 receipts differ in page setup', () => {
  const narrow = renderReceiptHtml({ business, sale, labels, width: '58' });
  const wide = renderReceiptHtml({ business, sale, labels, width: '80' });
  const a4 = renderReceiptHtml({ business, sale, labels, width: 'a4' });
  assert.match(narrow, /58mm/);
  assert.match(wide, /80mm/);
  assert.match(a4, /A4/);
});

test('receipt HTML escapes customer-supplied text (no invoice XSS)', () => {
  const html = renderReceiptHtml({ business, sale, labels, width: '58' });
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.match(html, /&lt;script&gt;/);
});

test('the customer due is printed on a credit bill', () => {
  const html = renderReceiptHtml({ business, sale, labels, width: '58' });
  assert.match(html, /Balance due/);
  assert.match(html, /750\.00/);
});

test('WhatsApp text receipt carries the same totals and due amount', () => {
  const named = { ...sale, customerName: 'Nimal Perera' };
  const text = renderReceiptText({ business, sale: named, labels, width: '58' });
  assert.match(text, /Arro Grocers/);
  assert.match(text, /AR-0007/);
  assert.match(text, /Rs 1,750\.00/);
  assert.match(text, /Balance due/);
  assert.match(text, /Nimal Perera/);
  // Plain text for WhatsApp — no markup may leak into the message body.
  assert.ok(!/<div|<span|<table|<style/.test(text));
});

test('a paid bill shows no balance due and no change when nothing was tendered', () => {
  const paid: Sale = { ...sale, dueMinor: 0, paidMinor: 175_000, status: 'paid', payments: [
    { id: 'p1', saleId: 's1', method: 'cash', amountMinor: 175_000, receivedAt: '2026-11-30T09:15:00.000Z' },
  ] };
  const html = renderReceiptHtml({ business, sale: paid, labels, width: '58' });
  assert.ok(!html.includes('Balance due'));
  assert.ok(!html.includes('Change'));
});

test('cash change is shown when the customer tenders more than the bill', () => {
  const withChange: Sale = { ...sale, status: 'paid', dueMinor: 0, paidMinor: 175_000, payments: [
    { id: 'p1', saleId: 's1', method: 'cash', amountMinor: 175_000, tenderedMinor: 200_000, receivedAt: '2026-11-30T09:15:00.000Z' },
  ] };
  const html = renderReceiptHtml({ business, sale: withChange, labels, width: '58' });
  assert.match(html, /Change/);
  assert.match(html, /250\.00/);
});
