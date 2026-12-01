/**
 * cart.ts — pure billing engine. Given a cart, returns every figure printed on
 * a bill. No React, no database, no platform APIs: unit-testable in isolation.
 */

import { lineAmount, percentOf, roundHalfUp, summariseVat, vatForAmount, type VatBreakdownLine } from './money';
import type { Unit, VatMode } from './types';

export interface CartLine {
  key: string;
  productId?: string | null;
  name: string;
  unit: Unit;
  qtyMilli: number;
  unitPriceMinor: number;
  costMinor: number;
  /** Fixed-amount discount for the whole line, in minor units. */
  discountMinor: number;
  vatRateBp: number;
  vatMode: VatMode;
  note?: string | null;
}

export interface CartTotalsInput {
  lines: CartLine[];
  /** Bill-level discount, fixed amount. */
  billDiscountMinor?: number;
  /** Extra charges (delivery, packing…). */
  chargeMinor?: number;
  chargeVatRateBp?: number;
}

export interface CartTotals {
  subtotalMinor: number;       // gross line totals before discounts (VAT-inclusive where applicable)
  lineDiscountMinor: number;
  billDiscountMinor: number;
  discountMinor: number;       // line + bill
  taxableMinor: number;        // net of VAT
  vatMinor: number;
  chargeMinor: number;
  chargeVatMinor: number;
  totalMinor: number;          // what the customer pays
  costMinor: number;
  itemCount: number;
  qtyCountMilli: number;
  vatLines: VatBreakdownLine[];
  /** Per-line computed values, parallel to `lines`. */
  computed: ComputedLine[];
}

export interface ComputedLine {
  key: string;
  grossMinor: number;
  discountMinor: number;
  netMinor: number;      // gross − discount
  taxableMinor: number;
  vatMinor: number;
  totalMinor: number;    // net + tax when exclusive, net when inclusive
}

const cents = (n: number) => roundHalfUp(n);

/**
 * Compute the full bill.
 *
 * Discount strategy: line discounts first, then the bill discount is spread
 * proportionally over the discounted lines so VAT stays correct per rate.
 */
export function computeCart(input: CartTotalsInput): CartTotals {
  const billDiscountMinor = Math.max(0, cents(input.billDiscountMinor ?? 0));
  const chargeMinor = Math.max(0, cents(input.chargeMinor ?? 0));
  const chargeVatRateBp = Math.max(0, input.chargeVatRateBp ?? 0);

  const raw = input.lines.map((line) => {
    const gross = lineAmount(line.unitPriceMinor, line.qtyMilli);
    const discount = Math.min(gross, Math.max(0, cents(line.discountMinor)));
    return { line, gross, discount, net: gross - discount };
  });

  const totalNet = raw.reduce((sum, r) => sum + r.net, 0);
  const subtotalMinor = raw.reduce((sum, r) => sum + r.gross, 0);
  const lineDiscountMinor = raw.reduce((sum, r) => sum + r.discount, 0);

  // Spread the bill discount proportionally; the last line absorbs rounding drift.
  let allocated = 0;
  const computed: ComputedLine[] = [];
  const vatLines: VatBreakdownLine[] = [];

  raw.forEach((r, index) => {
    let share = 0;
    if (billDiscountMinor > 0 && totalNet > 0) {
      share = index === raw.length - 1
        ? Math.min(billDiscountMinor - allocated, r.net)
        : Math.min(cents((r.net * billDiscountMinor) / totalNet), r.net);
      allocated += share;
    }
    const net = r.net - share;
    const { taxableMinor, taxMinor } = vatForAmount(net, r.line.vatRateBp, r.line.vatMode === 'inclusive');
    const total = r.line.vatMode === 'inclusive' ? net : net + taxMinor;
    vatLines.push({
      rateBasisPoints: r.line.vatRateBp,
      taxableMinor,
      taxMinor,
      inclusive: r.line.vatMode === 'inclusive',
    });
    computed.push({
      key: r.line.key,
      grossMinor: r.gross,
      discountMinor: r.discount + share,
      netMinor: net,
      taxableMinor,
      vatMinor: taxMinor,
      totalMinor: total,
    });
  });

  // Extra charges may or may not attract VAT.
  const chargeVat = vatForAmount(chargeMinor, chargeVatRateBp, false);
  if (chargeMinor > 0 && chargeVatRateBp > 0) {
    vatLines.push({ rateBasisPoints: chargeVatRateBp, taxableMinor: chargeVat.taxableMinor, taxMinor: chargeVat.taxMinor, inclusive: false });
  }

  const taxableMinor = computed.reduce((s, c) => s + c.taxableMinor, 0) + (chargeMinor > 0 ? chargeVat.taxableMinor : 0);
  const vatMinor = computed.reduce((s, c) => s + c.vatMinor, 0) + chargeVat.taxMinor;
  const itemsTotal = computed.reduce((s, c) => s + c.totalMinor, 0);
  const totalMinor = itemsTotal + chargeMinor + chargeVat.taxMinor;
  const costMinor = raw.reduce((s, r) => s + lineAmount(r.line.costMinor, r.line.qtyMilli), 0);

  return {
    subtotalMinor,
    lineDiscountMinor,
    billDiscountMinor,
    discountMinor: lineDiscountMinor + billDiscountMinor,
    taxableMinor,
    vatMinor,
    chargeMinor,
    chargeVatMinor: chargeVat.taxMinor,
    totalMinor,
    costMinor,
    itemCount: input.lines.length,
    qtyCountMilli: input.lines.reduce((s, l) => s + l.qtyMilli, 0),
    vatLines: summariseVat(vatLines),
    computed,
  };
}

/** Round a total to the nearest step (e.g. 1.00 for cash) — returns the adjustment. */
export function roundCash(totalMinor: number, stepMinor: number): number {
  if (stepMinor <= 0) return 0;
  return Math.round(totalMinor / stepMinor) * stepMinor - totalMinor;
}

/**
 * Cash tender rounding: the amount a customer hands over, rounded *up* to the
 * next step (e.g. Rs 5). Always >= total, so the sale is never left short and
 * the till always balances; the surplus is returned as change.
 */
export function roundCashUp(totalMinor: number, stepMinor: number): number {
  if (stepMinor <= 0 || totalMinor <= 0) return totalMinor;
  return Math.ceil(totalMinor / stepMinor) * stepMinor;
}

/** Split a total across payments; returns the remaining balance (0 when settled). */
export function remainingDue(totalMinor: number, paidPayments: number[]): number {
  return totalMinor - paidPayments.reduce((s, p) => s + p, 0);
}

/** Percentage helper for the UI (% field → minor amount). */
export function discountFromPercent(baseMinor: number, percent: number): number {
  return percentOf(baseMinor, Math.round(percent * 100));
}
