/**
 * schema.ts — versioned, forward-only SQL migrations.
 * Runs against expo-sqlite on native and the WASM-backed expo-sqlite on web,
 * so the exact same SQL executes on every platform.
 */

export const SCHEMA_VERSION = 4;

export const MIGRATIONS: { version: number; statements: string[] }[] = [
  {
    version: 1,
    statements: [
      `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);`,
      `CREATE TABLE IF NOT EXISTS business (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        legal_name TEXT,
        address TEXT,
        phone TEXT,
        email TEXT,
        logo_uri TEXT,
        vat_number TEXT,
        tin TEXT,
        currency TEXT NOT NULL DEFAULT 'LKR',
        default_vat_rate_bp INTEGER NOT NULL DEFAULT 1800,
        vat_mode TEXT NOT NULL DEFAULT 'inclusive',
        receipt_footer TEXT,
        bill_prefix TEXT NOT NULL DEFAULT 'AR',
        bill_next_number INTEGER NOT NULL DEFAULT 1,
        low_stock_default INTEGER NOT NULL DEFAULT 5,
        language TEXT NOT NULL DEFAULT 'en',
        receipt_width TEXT NOT NULL DEFAULT '58',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS category (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL,
        name TEXT NOT NULL,
        color TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS product (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL,
        category_id TEXT,
        name TEXT NOT NULL,
        sku TEXT,
        barcode TEXT,
        unit TEXT NOT NULL DEFAULT 'pcs',
        price_minor INTEGER NOT NULL DEFAULT 0,
        cost_minor INTEGER NOT NULL DEFAULT 0,
        vat_rate_bp INTEGER NOT NULL DEFAULT 1800,
        vat_mode TEXT NOT NULL DEFAULT 'inclusive',
        stock_milli INTEGER NOT NULL DEFAULT 0,
        low_stock_milli INTEGER NOT NULL DEFAULT 0,
        track_stock INTEGER NOT NULL DEFAULT 1,
        image_uri TEXT,
        notes TEXT,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE INDEX IF NOT EXISTS idx_product_business ON product(business_id, active);
       CREATE INDEX IF NOT EXISTS idx_product_barcode ON product(barcode);
       CREATE INDEX IF NOT EXISTS idx_product_name ON product(name);
       CREATE INDEX IF NOT EXISTS idx_product_category ON product(category_id);`,
      `CREATE TABLE IF NOT EXISTS customer (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        notes TEXT,
        balance_minor INTEGER NOT NULL DEFAULT 0,
        credit_limit_minor INTEGER NOT NULL DEFAULT 0,
        loyalty_points INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE INDEX IF NOT EXISTS idx_customer_business ON customer(business_id);
       CREATE INDEX IF NOT EXISTS idx_customer_phone ON customer(phone);`,
      `CREATE TABLE IF NOT EXISTS sale (
        id TEXT PRIMARY KEY NOT NULL,
        number TEXT NOT NULL,
        business_id TEXT NOT NULL,
        customer_id TEXT,
        customer_name TEXT,
        status TEXT NOT NULL DEFAULT 'paid',
        subtotal_minor INTEGER NOT NULL DEFAULT 0,
        discount_minor INTEGER NOT NULL DEFAULT 0,
        charge_minor INTEGER NOT NULL DEFAULT 0,
        vat_minor INTEGER NOT NULL DEFAULT 0,
        total_minor INTEGER NOT NULL DEFAULT 0,
        paid_minor INTEGER NOT NULL DEFAULT 0,
        due_minor INTEGER NOT NULL DEFAULT 0,
        cost_minor INTEGER NOT NULL DEFAULT 0,
        note TEXT,
        staff_name TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_sale_created ON sale(created_at);
       CREATE INDEX IF NOT EXISTS idx_sale_customer ON sale(customer_id);
       CREATE INDEX IF NOT EXISTS idx_sale_status ON sale(status);`,
      `CREATE TABLE IF NOT EXISTS sale_item (
        id TEXT PRIMARY KEY NOT NULL,
        sale_id TEXT NOT NULL,
        product_id TEXT,
        name_snapshot TEXT NOT NULL,
        unit TEXT NOT NULL DEFAULT 'pcs',
        qty_milli INTEGER NOT NULL DEFAULT 0,
        unit_price_minor INTEGER NOT NULL DEFAULT 0,
        discount_minor INTEGER NOT NULL DEFAULT 0,
        vat_rate_bp INTEGER NOT NULL DEFAULT 0,
        vat_mode TEXT NOT NULL DEFAULT 'inclusive',
        line_total_minor INTEGER NOT NULL DEFAULT 0,
        vat_minor INTEGER NOT NULL DEFAULT 0,
        note TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0
      );`,
      `CREATE INDEX IF NOT EXISTS idx_sale_item_sale ON sale_item(sale_id);
       CREATE INDEX IF NOT EXISTS idx_sale_item_product ON sale_item(product_id);`,
      `CREATE TABLE IF NOT EXISTS payment (
        id TEXT PRIMARY KEY NOT NULL,
        sale_id TEXT NOT NULL,
        method TEXT NOT NULL,
        amount_minor INTEGER NOT NULL DEFAULT 0,
        tendered_minor INTEGER,
        reference TEXT,
        received_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_payment_sale ON payment(sale_id);`,
      `CREATE TABLE IF NOT EXISTS stock_movement (
        id TEXT PRIMARY KEY NOT NULL,
        product_id TEXT NOT NULL,
        delta_milli INTEGER NOT NULL,
        reason TEXT NOT NULL,
        ref_type TEXT,
        ref_id TEXT,
        note TEXT,
        staff_name TEXT,
        created_at TEXT NOT NULL
      );`,
      `CREATE INDEX IF NOT EXISTS idx_stock_movement_product ON stock_movement(product_id, created_at);`,
      `CREATE TABLE IF NOT EXISTS expense (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL,
        category TEXT NOT NULL,
        amount_minor INTEGER NOT NULL DEFAULT 0,
        note TEXT,
        expense_date TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS contact_payment (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL,
        customer_id TEXT,
        supplier_id TEXT,
        direction TEXT NOT NULL,
        amount_minor INTEGER NOT NULL DEFAULT 0,
        method TEXT NOT NULL DEFAULT 'cash',
        note TEXT,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS supplier (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        balance_minor INTEGER NOT NULL DEFAULT 0,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS held_bill (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL,
        label TEXT,
        cart_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS sync_queue (
        id TEXT PRIMARY KEY NOT NULL,
        entity TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        op TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        last_error TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS activity_log (
        id TEXT PRIMARY KEY NOT NULL,
        business_id TEXT NOT NULL,
        action TEXT NOT NULL,
        detail TEXT,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS setting (
        key TEXT PRIMARY KEY NOT NULL,
        value_json TEXT NOT NULL
      );`,
    ],
  },
  {
    // v2 — supplier payables ledger support + sale void metadata
    version: 2,
    statements: [
      `ALTER TABLE sale ADD COLUMN void_reason TEXT;`,
      `ALTER TABLE sale ADD COLUMN parent_sale_id TEXT;`,
      `CREATE INDEX IF NOT EXISTS idx_contact_payment_customer ON contact_payment(customer_id, created_at);`,
      `CREATE INDEX IF NOT EXISTS idx_expense_date ON expense(expense_date);`,
    ],
  },
  {
    // v3 — full-text product search + seed marker
    version: 3,
    statements: [
      `CREATE VIRTUAL TABLE IF NOT EXISTS product_fts USING fts5(
        name, sku, barcode, product_id UNINDEXED, tokenize='unicode61'
      );`,
    ],
  },
  {
    // v4 — customer loyalty + sale payment summary cache
    version: 4,
    statements: [
      `ALTER TABLE sale ADD COLUMN payment_summary TEXT;`,
      `CREATE INDEX IF NOT EXISTS idx_sale_due ON sale(due_minor) WHERE due_minor > 0;`,
    ],
  },
];
