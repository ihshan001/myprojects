/**
 * useAppStore — global app state: business, settings, and the live cart.
 *
 * The cart is persisted to SQLite on every mutation (debounced) so a crash or
 * power cut never loses a bill in progress.
 */

import { create } from 'zustand';
import { getDatabase } from '../db';
import { getBusiness, listCategories, listProducts, setActiveBusiness, updateBusiness, type ProductQuery } from '../db/repositories';
import type { Business, Category, Product } from '../core/types';
import type { CartLine } from '../core/cart';
import { uuid } from '../lib/format';
import { initI18n } from '../i18n';

const CART_STORAGE_KEY = 'cart_draft';

export interface CartState {
  lines: CartLine[];
  customerId: string | null;
  customerName: string | null;
  billDiscountMinor: number;
  chargeMinor: number;
  chargeLabel: string;
  note: string;
  editingSaleId: string | null;
  editingSaleNumber: string | null;
}

interface AppState {
  ready: boolean;
  business: Business | null;
  categories: Category[];
  products: Product[];
  cart: CartState;
  language: string;
  homeRefresh: number;
  init: () => Promise<void>;
  reloadBusiness: () => Promise<void>;
  reloadCatalog: (query?: Omit<ProductQuery, 'businessId'>) => Promise<void>;
  reloadCategories: () => Promise<void>;
  setLanguage: (code: string) => Promise<void>;
  /** Switches the open shop and reloads everything scoped to it. */
  switchBusiness: (id: string) => Promise<void>;
  bumpHome: () => void;
  // cart actions
  addLine: (product: Product, qtyMilli?: number) => void;
  updateLine: (key: string, patch: Partial<CartLine>) => void;
  removeLine: (key: string) => void;
  clearCart: () => void;
  setCustomer: (id: string | null, name?: string | null) => void;
  setBillDiscount: (minor: number) => void;
  setCharge: (minor: number, label?: string) => void;
  setNote: (note: string) => void;
  restoreCart: (cart: Partial<CartState>) => void;
  setEditingSale: (id: string | null, number?: string | null) => void;
  persistCart: () => Promise<void>;
  loadCartDraft: () => Promise<boolean>;
}

const emptyCart: CartState = {
  lines: [],
  customerId: null,
  customerName: null,
  billDiscountMinor: 0,
  chargeMinor: 0,
  chargeLabel: '',
  note: '',
  editingSaleId: null,
  editingSaleNumber: null,
};

let cartSaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleCartSave(get: () => AppState) {
  if (cartSaveTimer) clearTimeout(cartSaveTimer);
  cartSaveTimer = setTimeout(() => {
    void get().persistCart();
  }, 250);
}

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  business: null,
  categories: [],
  products: [],
  cart: { ...emptyCart },
  language: 'en',
  homeRefresh: 0,

  init: async () => {
    const db = await getDatabase();
    const business = await getBusiness(db);
    let language = business?.language ?? null;
    language = await initI18n(language);
    set({ business, language, ready: true });
    if (business) {
      await get().reloadCategories();
      await get().reloadCatalog();
    }
  },

  reloadBusiness: async () => {
    const db = await getDatabase();
    const business = await getBusiness(db);
    set({ business });
  },

  switchBusiness: async (id) => {
    const db = await getDatabase();
    await setActiveBusiness(db, id);
    // The cart belonged to the shop being left, so it must not follow.
    set({ cart: { ...emptyCart }, products: [], categories: [] });
    await get().reloadBusiness();
    // Each shop carries its own language for its own staff. Apply it, but keep
    // the current one when the other shop has never been configured.
    const switched = get().business;
    if (switched?.language && switched.language !== get().language) {
      set({ language: await initI18n(switched.language) });
    }
    await get().reloadCategories();
    await get().reloadCatalog();
    set((st) => ({ homeRefresh: st.homeRefresh + 1 }));
  },

  reloadCatalog: async (query) => {
    const business = get().business;
    if (!business) return;
    const db = await getDatabase();
    const products = await listProducts(db, { businessId: business.id, ...query });
    set({ products });
  },

  reloadCategories: async () => {
    const business = get().business;
    if (!business) return;
    const db = await getDatabase();
    const categories = await listCategories(db, business.id);
    set({ categories });
  },

  setLanguage: async (code) => {
    await initI18n(code);
    const business = get().business;
    set({ language: code });
    if (business) {
      const db = await getDatabase();
      await updateBusiness(db, business.id, { language: code });
      set({ business: { ...business, language: code } });
    }
  },

  bumpHome: () => set((s) => ({ homeRefresh: s.homeRefresh + 1 })),

  addLine: (product, qtyMilli = 1000) => {
    const key = `${product.id}`;
    const { cart } = get();
    const existing = cart.lines.find((l) => l.key === key);
    let lines: CartLine[];
    if (existing) {
      lines = cart.lines.map((l) => (l.key === key ? { ...l, qtyMilli: l.qtyMilli + qtyMilli } : l));
    } else {
      lines = [
        ...cart.lines,
        {
          key,
          productId: product.id,
          name: product.name,
          unit: product.unit,
          qtyMilli,
          unitPriceMinor: product.priceMinor,
          costMinor: product.costMinor,
          discountMinor: 0,
          vatRateBp: product.vatRateBp,
          vatMode: product.vatMode,
          note: null,
        },
      ];
    }
    set({ cart: { ...cart, lines } });
    scheduleCartSave(get);
  },

  updateLine: (key, patch) => {
    const { cart } = get();
    const lines = cart.lines
      .map((l) => (l.key === key ? { ...l, ...patch } : l))
      .filter((l) => l.qtyMilli > 0);
    set({ cart: { ...cart, lines } });
    scheduleCartSave(get);
  },

  removeLine: (key) => {
    const { cart } = get();
    set({ cart: { ...cart, lines: cart.lines.filter((l) => l.key !== key) } });
    scheduleCartSave(get);
  },

  clearCart: () => {
    set({ cart: { ...emptyCart } });
    scheduleCartSave(get);
  },

  setCustomer: (id, name) => {
    const { cart } = get();
    set({ cart: { ...cart, customerId: id, customerName: name ?? null } });
    scheduleCartSave(get);
  },

  setBillDiscount: (minor) => {
    const { cart } = get();
    set({ cart: { ...cart, billDiscountMinor: Math.max(0, minor) } });
    scheduleCartSave(get);
  },

  setCharge: (minor, label) => {
    const { cart } = get();
    set({ cart: { ...cart, chargeMinor: Math.max(0, minor), chargeLabel: label ?? cart.chargeLabel } });
    scheduleCartSave(get);
  },

  setNote: (note) => {
    const { cart } = get();
    set({ cart: { ...cart, note } });
    scheduleCartSave(get);
  },

  restoreCart: (cart) => {
    set({ cart: { ...emptyCart, ...cart } });
    scheduleCartSave(get);
  },

  setEditingSale: (id, number) => {
    const { cart } = get();
    set({ cart: { ...cart, editingSaleId: id, editingSaleNumber: number ?? null } });
  },

  persistCart: async () => {
    try {
      const db = await getDatabase();
      const cart = get().cart;
      const empty = cart.lines.length === 0 && !cart.customerId && !cart.note;
      if (empty) {
        await db.run('DELETE FROM setting WHERE key = ?', CART_STORAGE_KEY);
        return;
      }
      await db.run(
        'INSERT INTO setting (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json',
        [CART_STORAGE_KEY, JSON.stringify(cart)],
      );
    } catch {
      // A failed draft save must never block billing.
    }
  },

  loadCartDraft: async () => {
    try {
      const db = await getDatabase();
      const row = await db.get<{ value_json: string }>('SELECT value_json FROM setting WHERE key = ?', CART_STORAGE_KEY);
      if (!row) return false;
      const cart = JSON.parse(row.value_json) as CartState;
      if (!cart.lines?.length) return false;
      set({ cart: { ...emptyCart, ...cart } });
      return true;
    } catch {
      return false;
    }
  },
}));

export function newLineKey(): string {
  return uuid();
}
