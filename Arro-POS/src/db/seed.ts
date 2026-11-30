/**
 * seed.ts — the starter item library and the "sample shop".
 *
 * A brand-new shop gets a sensible grocery library it can bill from in seconds.
 * The optional sample shop adds categories + products + one demo customer so a
 * curious shopkeeper can press one button and try the whole flow.
 */

import { getDatabase, type Database } from './index';
import {
  createSale, getBusiness, listCategories, saveCategory, saveCustomer, saveProduct,
} from './repositories';
import { uuid } from '../lib/format';
import { computeCart } from '../core/cart';

interface SeedProduct {
  name: string;
  category: string;
  price: number; // major units
  cost: number;
  stock: number;
  unit?: 'pcs' | 'kg' | 'g' | 'l' | 'ml' | 'pack';
  barcode?: string;
}

const STARTER_CATEGORIES = ['Groceries', 'Beverages', 'Snacks', 'Household', 'Fresh', 'Other'];

const STARTER_LIBRARY: SeedProduct[] = [
  { name: 'Samba Rice 5kg', category: 'Groceries', price: 1450, cost: 1320, stock: 24, barcode: '4791001000015' },
  { name: 'White Sugar 1kg', category: 'Groceries', price: 265, cost: 235, stock: 40 },
  { name: 'Red Lentils 1kg', category: 'Groceries', price: 420, cost: 380, stock: 30 },
  { name: 'Coconut Milk 400ml', category: 'Groceries', price: 165, cost: 140, stock: 48 },
  { name: 'Wheat Flour 1kg', category: 'Groceries', price: 235, cost: 205, stock: 36 },
  { name: 'Ceylon Tea 100g', category: 'Beverages', price: 380, cost: 330, stock: 25 },
  { name: 'Instant Coffee 50g', category: 'Beverages', price: 690, cost: 610, stock: 14 },
  { name: 'Fresh Milk 1L', category: 'Beverages', price: 420, cost: 375, stock: 20 },
  { name: 'Bottled Water 1L', category: 'Beverages', price: 90, cost: 65, stock: 96 },
  { name: 'Coca-Cola 400ml', category: 'Beverages', price: 180, cost: 145, stock: 60 },
  { name: 'Milk Biscuits 200g', category: 'Snacks', price: 150, cost: 120, stock: 50 },
  { name: 'Potato Chips 100g', category: 'Snacks', price: 240, cost: 190, stock: 45 },
  { name: 'Chocolate Bar 50g', category: 'Snacks', price: 160, cost: 125, stock: 70 },
  { name: 'Soap Bar 100g', category: 'Household', price: 140, cost: 110, stock: 55 },
  { name: 'Detergent Powder 500g', category: 'Household', price: 320, cost: 275, stock: 26 },
  { name: 'Toothpaste 100g', category: 'Household', price: 410, cost: 350, stock: 22 },
  { name: 'Coconut (each)', category: 'Fresh', price: 120, cost: 95, stock: 80, barcode: '2000000000012' },
  { name: 'Banana (kg)', category: 'Fresh', price: 280, cost: 220, stock: 30, unit: 'kg' },
  { name: 'Tomato (kg)', category: 'Fresh', price: 340, cost: 275, stock: 18, unit: 'kg' },
  { name: 'Green Chilli (100g)', category: 'Fresh', price: 90, cost: 65, stock: 25, unit: 'g' },
  { name: 'Paper Bags (10 pcs)', category: 'Other', price: 60, cost: 40, stock: 100 },
  { name: 'Delivery charge', category: 'Other', price: 200, cost: 0, stock: 0 },
];

async function categoryIdByName(db: Database, businessId: string, name: string): Promise<string | null> {
  const existing = await listCategories(db, businessId);
  return existing.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id ?? null;
}

async function ensureCategories(db: Database, businessId: string, names: string[]): Promise<void> {
  const existing = await listCategories(db, businessId);
  let order = existing.length;
  for (const name of names) {
    if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) continue;
    await saveCategory(db, { businessId, name, sortOrder: order++, color: '#C8553D' });
  }
}

/** A clean shop starts with categories + a starter product library. */
export async function seedStarterLibrary(db?: Database): Promise<void> {
  const database = db ?? (await getDatabase());
  const business = await getBusiness(database);
  if (!business) return;
  await ensureCategories(database, business.id, STARTER_CATEGORIES);
  const categories = await listCategories(database, business.id);
  for (const item of STARTER_LIBRARY) {
    const cat = categories.find((c) => c.name === item.category);
    await saveProduct(database, {
      businessId: business.id,
      name: item.name,
      categoryId: cat?.id ?? null,
      priceMinor: Math.round(item.price * 100),
      costMinor: Math.round(item.cost * 100),
      stockMilli: Math.round(item.stock * 1000),
      lowStockMilli: 5_000,
      unit: item.unit ?? 'pcs',
      barcode: item.barcode ?? null,
      vatRateBp: business.defaultVatRateBp,
      vatMode: business.vatMode,
      trackStock: item.stock > 0,
    });
  }
}

/** Sample shop: richer catalogue + one demo customer for the "Try it" flow. */
export async function seedSampleShop(db?: Database): Promise<void> {
  const database = db ?? (await getDatabase());
  const business = await getBusiness(database);
  if (!business) return;
  await seedStarterLibrary(database);
  await saveCustomer(database, {
    businessId: business.id,
    name: 'Nimal Perera',
    phone: '0771234567',
    address: '12 Temple Road, Kalmunai',
    creditLimitMinor: 50_000,
  });
  const cats = await listCategories(database, business.id);
  const extras: SeedProduct[] = [
    { name: 'Eggs (10 pcs)', category: 'Fresh', price: 480, cost: 430, stock: 25 },
    { name: 'Bread Loaf 450g', category: 'Fresh', price: 180, cost: 150, stock: 30 },
    { name: 'Curd 80g', category: 'Fresh', price: 110, cost: 85, stock: 40 },
    { name: 'King Coconut', category: 'Beverages', price: 130, cost: 100, stock: 35 },
    { name: 'Ginger (100g)', category: 'Fresh', price: 120, cost: 85, stock: 20, unit: 'g' },
    { name: 'Onion (kg)', category: 'Fresh', price: 390, cost: 330, stock: 22, unit: 'kg' },
  ];
  for (const item of extras) {
    const cat = cats.find((c) => c.name === item.category);
    await saveProduct(database, {
      businessId: business.id,
      name: item.name,
      categoryId: cat?.id ?? null,
      priceMinor: Math.round(item.price * 100),
      costMinor: Math.round(item.cost * 100),
      stockMilli: item.stock * 1000,
      lowStockMilli: 5_000,
      unit: item.unit ?? 'pcs',
      vatRateBp: business.defaultVatRateBp,
      vatMode: business.vatMode,
      trackStock: true,
    });
  }
}

/** Generates a handful of believable bills so the dashboard is not empty. */
export async function seedDemoSales(days = 6): Promise<void> {
  const database = await getDatabase();
  const business = await getBusiness(database);
  if (!business) return;
  const products = (await database.all<{
    id: string; name: string; unit: string; price_minor: number; cost_minor: number;
    vat_rate_bp: number; vat_mode: string;
  }>('SELECT id, name, unit, price_minor, cost_minor, vat_rate_bp, vat_mode FROM product WHERE business_id=? LIMIT 12',
    business.id));
  if (products.length === 0) return;
  const customer = await database.get<{ id: string }>('SELECT id FROM customer WHERE business_id=? LIMIT 1', business.id);
  for (let d = days; d >= 0; d -= 1) {
    const bills = 2 + ((d * 7 + 3) % 4);
    for (let b = 0; b < bills; b += 1) {
      const picks = 1 + ((d + b) % 3);
      const lines = Array.from({ length: picks }, (_, i) => {
        const p = products[(d * 3 + b * 5 + i) % products.length];
        const qty = p.unit === 'kg' ? 1000 * (1 + (i % 2)) : 1000 * (1 + (i % 3));
        return {
          key: `${p.id}-${i}`,
          productId: p.id,
          name: p.name,
          unit: p.unit as 'pcs' | 'kg',
          qtyMilli: qty,
          unitPriceMinor: Number(p.price_minor),
          costMinor: Number(p.cost_minor),
          discountMinor: 0,
          vatRateBp: Number(p.vat_rate_bp),
          vatMode: p.vat_mode as 'inclusive' | 'exclusive',
        };
      });
      const createdAt = new Date();
      createdAt.setDate(createdAt.getDate() - d);
      createdAt.setHours(9 + ((b * 3) % 9), (b * 17) % 60, 0, 0);
      const useCredit = customer && (d + b) % 5 === 0;
      const totals = computeCart({ lines });
      await createSale(database, {
        businessId: business.id,
        customerId: useCredit ? customer!.id : null,
        lines,
        billDiscountMinor: 0,
        chargeMinor: 0,
        // Pay exactly what the bill comes to — never a fixed guessed amount.
        payments: useCredit ? [] : [{ method: b % 2 === 0 ? 'cash' : 'card', amountMinor: totals.totalMinor, tenderedMinor: totals.totalMinor }],
        createdAt: createdAt.toISOString(),
      });
      if (useCredit) {
        // createSale records actual due; the demo payment array above is skipped on credit bills.
      }
    }
  }
}

export { STARTER_LIBRARY, STARTER_CATEGORIES };
