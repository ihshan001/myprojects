/** Memoised cart totals shared by the cart bar, payment sheet and receipt. */

import { useMemo } from 'react';
import { computeCart, type CartTotals } from '../core/cart';
import { useAppStore } from '../state/useAppStore';

export function useCartTotals(): CartTotals {
  const cart = useAppStore((s) => s.cart);
  return useMemo(() => computeCart({
    lines: cart.lines,
    billDiscountMinor: cart.billDiscountMinor,
    chargeMinor: cart.chargeMinor,
  }), [cart.lines, cart.billDiscountMinor, cart.chargeMinor]);
}
