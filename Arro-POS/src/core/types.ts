/**
 * types.ts — the single source of truth for domain shapes.
 * Every field that syncs later carries a UUID; money is always integer minor units.
 */

export type Unit = 'pcs' | 'g' | 'kg' | 'ml' | 'l' | 'm' | 'ft' | 'box' | 'pack' | 'dozen' | 'hour' | 'service';

export const UNIT_FACTORS: Record<Unit, number> = {
  pcs: 1000, box: 1000, pack: 1000, dozen: 1000, service: 1000, hour: 1000,
  m: 1000, ft: 1000,
  g: 1, ml: 1, kg: 1000, l: 1000,
};

export const LOOSE_UNITS: Unit[] = ['g', 'kg', 'ml', 'l', 'm', 'ft'];

export type VatMode = 'inclusive' | 'exclusive';

export type SaleStatus = 'held' | 'estimate' | 'paid' | 'partial' | 'credit' | 'void' | 'returned';

export type PaymentMethod = 'cash' | 'card' | 'qr' | 'bank' | 'credit' | 'other';

export const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'card', 'qr', 'bank', 'credit', 'other'];

export interface Business {
  id: string;
  name: string;
  legalName?: string;
  address?: string;
  phone?: string;
  email?: string;
  logoUri?: string;
  vatNumber?: string;
  tin?: string;
  currency: string;
  defaultVatRateBp: number;
  vatMode: VatMode;
  receiptFooter?: string;
  billPrefix: string;
  billNextNumber: number;
  lowStockDefault: number;
  language: string;
  receiptWidth: '58' | '80' | 'a4';
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  businessId: string;
  name: string;
  color?: string;
  sortOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  businessId: string;
  categoryId?: string | null;
  name: string;
  sku?: string | null;
  barcode?: string | null;
  unit: Unit;
  /** Selling price per unit in minor units. For loose items this is per base display unit (kg, l). */
  priceMinor: number;
  costMinor: number;
  vatRateBp: number;
  vatMode: VatMode;
  stockMilli: number;
  lowStockMilli: number;
  trackStock: boolean;
  imageUri?: string | null;
  notes?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  /** Positive = customer owes us money. */
  balanceMinor: number;
  creditLimitMinor: number;
  loyaltyPoints: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface SaleItem {
  id: string;
  saleId: string;
  productId?: string | null;
  nameSnapshot: string;
  unit: Unit;
  /** quantity × 1000 (so 0.25 kg = 250) */
  qtyMilli: number;
  unitPriceMinor: number;
  discountMinor: number;
  vatRateBp: number;
  vatMode: VatMode;
  lineTotalMinor: number;
  vatMinor: number;
  note?: string | null;
  sortOrder: number;
}

export interface Payment {
  id: string;
  saleId: string;
  method: PaymentMethod;
  amountMinor: number;
  tenderedMinor?: number | null;
  reference?: string | null;
  receivedAt: string;
}

export interface Sale {
  id: string;
  number: string;
  businessId: string;
  customerId?: string | null;
  customerName?: string | null;
  status: SaleStatus;
  subtotalMinor: number;
  discountMinor: number;
  chargeMinor: number;
  vatMinor: number;
  totalMinor: number;
  paidMinor: number;
  dueMinor: number;
  costMinor: number;
  note?: string | null;
  staffName?: string | null;
  createdAt: string;
  updatedAt: string;
  items?: SaleItem[];
  payments?: Payment[];
}

export interface StockMovement {
  id: string;
  productId: string;
  deltaMilli: number;
  reason: 'sale' | 'return' | 'adjust' | 'purchase' | 'count' | 'initial';
  refType?: string | null;
  refId?: string | null;
  note?: string | null;
  staffName?: string | null;
  createdAt: string;
}

export interface Expense {
  id: string;
  businessId: string;
  category: string;
  amountMinor: number;
  note?: string | null;
  expenseDate: string;
  createdAt: string;
}

export interface ContactPayment {
  id: string;
  businessId: string;
  customerId?: string | null;
  supplierId?: string | null;
  direction: 'in' | 'out';
  amountMinor: number;
  method: PaymentMethod;
  note?: string | null;
  createdAt: string;
}

export interface Supplier {
  id: string;
  businessId: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  balanceMinor: number;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface HeldBill {
  id: string;
  businessId: string;
  label?: string | null;
  cartJson: string;
  createdAt: string;
}

export interface SyncQueueEntry {
  id: string;
  entity: string;
  entityId: string;
  op: 'create' | 'update' | 'delete';
  payloadJson: string;
  createdAt: string;
  attempts: number;
  lastError?: string | null;
}

export interface ActivityLogEntry {
  id: string;
  businessId: string;
  action: string;
  detail?: string | null;
  createdAt: string;
}
