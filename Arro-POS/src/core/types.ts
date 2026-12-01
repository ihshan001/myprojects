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
  contactName?: string | null;
  taxNumber?: string | null;
  /** Days of credit the supplier allows (0 = cash on delivery). */
  paymentTerms?: number;
  category?: string | null;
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

// ─────────────────────────────────────────────────────────────────────────────
// v5 domains — the rest of the reference app.
// ─────────────────────────────────────────────────────────────────────────────

export type PurchaseStatus = 'draft' | 'ordered' | 'partial' | 'received' | 'cancelled';
export interface PurchaseOrder {
  id: string;
  businessId: string;
  supplierId: string | null;
  supplierName: string | null;
  number: string;
  status: PurchaseStatus;
  orderedAt: string | null;
  expectedAt: string | null;
  receivedAt: string | null;
  subtotalMinor: number;
  discountMinor: number;
  vatMinor: number;
  totalMinor: number;
  paidMinor: number;
  dueMinor: number;
  note: string | null;
  staffName: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface PurchaseItem {
  id: string;
  purchaseId: string;
  productId: string | null;
  name: string;
  unit: Unit;
  qtyMilli: number;
  receivedMilli: number;
  unitCostMinor: number;
  vatRateBp: number;
  lineTotalMinor: number;
  sortOrder: number;
}
export type DocumentKind = 'estimate' | 'challan' | 'invoice';
export type DocumentStatus = 'draft' | 'sent' | 'accepted' | 'converted' | 'cancelled';
export interface BusinessDocument {
  id: string;
  businessId: string;
  kind: DocumentKind;
  number: string;
  customerId: string | null;
  customerName: string | null;
  status: DocumentStatus;
  saleId: string | null;
  subtotalMinor: number;
  totalMinor: number;
  validUntil: string | null;
  dueAt: string | null;
  note: string | null;
  convertedAt: string | null;
  createdAt: string;
}
export interface DocumentItem {
  id: string;
  documentId: string;
  productId: string | null;
  name: string;
  unit: Unit;
  qtyMilli: number;
  unitPriceMinor: number;
  discountMinor: number;
  lineTotalMinor: number;
  sortOrder: number;
}
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export interface RecurringInvoice {
  id: string;
  businessId: string;
  customerId: string | null;
  customerName: string | null;
  frequency: RecurringFrequency;
  nextRunAt: string | null;
  lastRunAt: string | null;
  active: boolean;
  payload: string;
  totalMinor: number;
  runs: number;
  createdAt: string;
}
export type StocktakeStatus = 'open' | 'counted' | 'posted';
export interface Stocktake {
  id: string;
  businessId: string;
  number: string;
  status: StocktakeStatus;
  countedAt: string | null;
  note: string | null;
  varianceMinor: number;
  createdAt: string;
}
export interface StocktakeItem {
  id: string;
  stocktakeId: string;
  productId: string;
  name: string;
  expectedMilli: number;
  countedMilli: number | null;
  varianceMilli: number;
}
export interface StockTransfer {
  id: string;
  businessId: string;
  fromPlace: string | null;
  toPlace: string | null;
  note: string | null;
  totalItems: number;
  status: 'draft' | 'done';
  createdAt: string;
}
export interface Wastage {
  id: string;
  businessId: string;
  productId: string | null;
  name: string;
  qtyMilli: number;
  costMinor: number;
  reason: string | null;
  createdAt: string;
}
export interface Batch {
  id: string;
  businessId: string;
  productId: string;
  code: string | null;
  expiryAt: string | null;
  qtyMilli: number;
  costMinor: number;
  createdAt: string;
}
export type SerialStatus = 'in_stock' | 'sold' | 'returned' | 'void';
export interface Serial {
  id: string;
  businessId: string;
  productId: string;
  serial: string;
  status: SerialStatus;
  saleId: string | null;
  soldAt: string | null;
  createdAt: string;
}
export type StaffRole = 'owner' | 'manager' | 'cashier' | 'accountant';
export interface Staff {
  id: string;
  businessId: string;
  name: string;
  role: StaffRole;
  phone: string | null;
  pin: string | null;
  salaryMinor: number | null;
  active: boolean;
  permissions: string | null;
  createdAt: string;
}
export interface Attendance {
  id: string;
  staffId: string;
  day: string;
  checkIn: string | null;
  checkOut: string | null;
  minutes: number;
  note: string | null;
}
export interface LoyaltyRule {
  id: string;
  businessId: string;
  name: string;
  earnPer100: number;
  redeemValueMinor: number;
  minSpendMinor: number;
  active: boolean;
  createdAt: string;
}
export type OfferKind = 'percent' | 'amount' | 'product';
export interface Offer {
  id: string;
  businessId: string;
  name: string;
  kind: OfferKind;
  valueBp: number;
  minSpendMinor: number;
  productId: string | null;
  categoryId: string | null;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  createdAt: string;
}
export interface PrintTemplate {
  id: string;
  businessId: string;
  name: string;
  width: '58' | '80' | 'a4';
  header: string | null;
  body: string | null;
  footer: string | null;
  isDefault: boolean;
  createdAt: string;
}
export interface PriceList {
  id: string;
  businessId: string;
  name: string;
  kind: 'retail' | 'wholesale' | 'custom';
  markupBp: number;
  active: boolean;
  createdAt: string;
}
export type TaxKind = 'vat' | 'gst' | 'tds' | 'income';
export interface TaxPeriod {
  id: string;
  businessId: string;
  kind: TaxKind;
  fromAt: string;
  toAt: string;
  outputMinor: number;
  inputMinor: number;
  netMinor: number;
  status: 'draft' | 'filed';
  filedAt: string | null;
  createdAt: string;
}
export interface CustomField {
  id: string;
  businessId: string;
  entity: 'product' | 'customer' | 'supplier';
  label: string;
  kind: 'text' | 'number' | 'date' | 'select';
  required: boolean;
  sortOrder: number;
}
export interface Note {
  id: string;
  businessId: string;
  title: string;
  body: string | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface AppNotification {
  id: string;
  businessId: string;
  kind: string;
  title: string;
  body: string | null;
  readAt: string | null;
  createdAt: string;
}
export interface JournalEntry {
  id: string;
  businessId: string;
  day: string;
  memo: string | null;
  debitMinor: number;
  creditMinor: number;
  account: string | null;
  createdAt: string;
}
export interface Asset {
  id: string;
  businessId: string;
  name: string;
  costMinor: number;
  purchasedAt: string | null;
  salvageMinor: number;
  lifeMonths: number;
  note: string | null;
  createdAt: string;
}

/** A catalogue line you sell but never hold stock of: a haircut, a repair. */
export interface Service {
  id: string;
  businessId: string;
  name: string;
  priceMinor: number;
  vatRateBp: number;
  unit: string;
  notes: string | null;
  active: boolean;
  createdAt: string;
}

/** A customer who buys at wholesale, with a credit ceiling. */
export interface Distributor {
  id: string;
  businessId: string;
  name: string;
  phone: string | null;
  address: string | null;
  priceListId: string | null;
  creditLimitMinor: number;
  notes: string | null;
  active: boolean;
  createdAt: string;
}
