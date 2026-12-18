/**
 * saleStatus.ts — one place that maps a sale status to its translated label.
 * Screens must never build i18n keys by string concatenation: a typo there
 * silently renders a raw key to the shopkeeper.
 */

import type { TFunction } from 'i18next';
import type { SaleStatus } from '../core/types';

const KEY: Record<SaleStatus, string> = {
  paid: 'sales.statusPaid',
  partial: 'sales.statusPartial',
  credit: 'sales.statusCredit',
  void: 'sales.statusVoid',
  held: 'sales.statusHeld',
  estimate: 'sales.statusEstimate',
  returned: 'sales.statusReturned',
};

export function saleStatusLabel(t: TFunction, status: SaleStatus): string {
  return t(KEY[status] ?? 'common.status');
}
