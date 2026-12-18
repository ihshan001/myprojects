/**
 * schema.ts — versioned, forward-only SQL migrations.
 * Runs against expo-sqlite on native and the WASM-backed expo-sqlite on web,
 * so the exact same SQL executes on every platform.
 */

export const SCHEMA_VERSION = 7;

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
        bill_prefix TEXT NOT NULL DEFAULT 'INV',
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
  {
    // v5 — the rest of the reference app: procurement, documents, stock ops,
    // staff, loyalty, print templates, tax reporting and settings.
    version: 5,
    statements: [
      // ---- procurement -------------------------------------------------
      `ALTER TABLE supplier ADD COLUMN contact_name TEXT;`,
      `ALTER TABLE supplier ADD COLUMN tax_number TEXT;`,
      `ALTER TABLE supplier ADD COLUMN payment_terms INTEGER DEFAULT 0;`,
      `ALTER TABLE supplier ADD COLUMN category TEXT;`,

      `CREATE TABLE IF NOT EXISTS purchase_order (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, supplier_id TEXT,
        supplier_name TEXT, number TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'draft',
        ordered_at TEXT, expected_at TEXT, received_at TEXT, subtotal_minor INTEGER NOT NULL DEFAULT 0,
        discount_minor INTEGER NOT NULL DEFAULT 0, vat_minor INTEGER NOT NULL DEFAULT 0,
        total_minor INTEGER NOT NULL DEFAULT 0, paid_minor INTEGER NOT NULL DEFAULT 0,
        due_minor INTEGER NOT NULL DEFAULT 0, note TEXT, staff_name TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS purchase_item (
        id TEXT PRIMARY KEY NOT NULL, purchase_id TEXT NOT NULL, product_id TEXT,
        name TEXT NOT NULL, unit TEXT NOT NULL DEFAULT 'pcs', qty_milli INTEGER NOT NULL,
        received_milli INTEGER NOT NULL DEFAULT 0, unit_cost_minor INTEGER NOT NULL,
        vat_rate_bp INTEGER NOT NULL DEFAULT 0, line_total_minor INTEGER NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0
      );`,
      `CREATE TABLE IF NOT EXISTS purchase_return (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, purchase_id TEXT,
        supplier_id TEXT, number TEXT NOT NULL, total_minor INTEGER NOT NULL DEFAULT 0,
        reason TEXT, created_at TEXT NOT NULL
      );`,

      // ---- documents ---------------------------------------------------
      `CREATE TABLE IF NOT EXISTS document (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, kind TEXT NOT NULL,
        number TEXT NOT NULL, customer_id TEXT, customer_name TEXT, status TEXT NOT NULL DEFAULT 'draft',
        sale_id TEXT, subtotal_minor INTEGER NOT NULL DEFAULT 0, total_minor INTEGER NOT NULL DEFAULT 0,
        valid_until TEXT, due_at TEXT, note TEXT, converted_at TEXT, staff_name TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );`,
      `CREATE TABLE IF NOT EXISTS document_item (
        id TEXT PRIMARY KEY NOT NULL, document_id TEXT NOT NULL, product_id TEXT,
        name TEXT NOT NULL, unit TEXT NOT NULL DEFAULT 'pcs', qty_milli INTEGER NOT NULL,
        unit_price_minor INTEGER NOT NULL, discount_minor INTEGER NOT NULL DEFAULT 0,
        line_total_minor INTEGER NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0
      );`,
      `CREATE TABLE IF NOT EXISTS recurring_invoice (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, customer_id TEXT,
        customer_name TEXT, frequency TEXT NOT NULL DEFAULT 'monthly', next_run_at TEXT,
        last_run_at TEXT, active INTEGER NOT NULL DEFAULT 1, payload TEXT NOT NULL,
        total_minor INTEGER NOT NULL DEFAULT 0, runs INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );`,

      // ---- stock operations --------------------------------------------
      `CREATE TABLE IF NOT EXISTS stocktake (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, number TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open', counted_at TEXT, note TEXT, variance_minor INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS stocktake_item (
        id TEXT PRIMARY KEY NOT NULL, stocktake_id TEXT NOT NULL, product_id TEXT NOT NULL,
        name TEXT NOT NULL, expected_milli INTEGER NOT NULL, counted_milli INTEGER,
        variance_milli INTEGER NOT NULL DEFAULT 0
      );`,
      `CREATE TABLE IF NOT EXISTS stock_transfer (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, from_place TEXT, to_place TEXT,
        note TEXT, total_items INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS stock_transfer_item (
        id TEXT PRIMARY KEY NOT NULL, transfer_id TEXT NOT NULL, product_id TEXT NOT NULL,
        name TEXT NOT NULL, qty_milli INTEGER NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS wastage (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, product_id TEXT,
        name TEXT NOT NULL, qty_milli INTEGER NOT NULL, cost_minor INTEGER NOT NULL DEFAULT 0,
        reason TEXT, created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS batch (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, product_id TEXT NOT NULL,
        code TEXT, expiry_at TEXT, qty_milli INTEGER NOT NULL DEFAULT 0,
        cost_minor INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS serial (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, product_id TEXT NOT NULL,
        serial TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'in_stock',
        sale_id TEXT, sold_at TEXT, created_at TEXT NOT NULL
      );`,

      // ---- staff & access ----------------------------------------------
      `CREATE TABLE IF NOT EXISTS staff (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'cashier', phone TEXT, pin TEXT, salary_minor INTEGER,
        active INTEGER NOT NULL DEFAULT 1, permissions TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS attendance (
        id TEXT PRIMARY KEY NOT NULL, staff_id TEXT NOT NULL, day TEXT NOT NULL,
        check_in TEXT, check_out TEXT, minutes INTEGER NOT NULL DEFAULT 0, note TEXT
      );`,
      `ALTER TABLE sale ADD COLUMN staff_id TEXT;`,

      // ---- loyalty & offers --------------------------------------------
      `CREATE TABLE IF NOT EXISTS loyalty_rule (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, name TEXT NOT NULL,
        earn_per_100 INTEGER NOT NULL DEFAULT 1, redeem_value_minor INTEGER NOT NULL DEFAULT 100,
        min_spend_minor INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS offer (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, name TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'percent', value_bp INTEGER NOT NULL DEFAULT 0,
        min_spend_minor INTEGER NOT NULL DEFAULT 0, product_id TEXT, category_id TEXT,
        starts_at TEXT, ends_at TEXT, active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS redemption (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, customer_id TEXT,
        offer_id TEXT, sale_id TEXT, amount_minor INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
      );`,

      // ---- printing, settings, tax, misc -------------------------------
      `CREATE TABLE IF NOT EXISTS print_template (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, name TEXT NOT NULL,
        width TEXT NOT NULL DEFAULT '58', header TEXT, body TEXT, footer TEXT,
        is_default INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS price_list (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, name TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'retail', markup_bp INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS price_list_item (
        id TEXT PRIMARY KEY NOT NULL, price_list_id TEXT NOT NULL, product_id TEXT NOT NULL,
        price_minor INTEGER NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS tax_period (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'vat',
        from_at TEXT NOT NULL, to_at TEXT NOT NULL, output_minor INTEGER NOT NULL DEFAULT 0,
        input_minor INTEGER NOT NULL DEFAULT 0, net_minor INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'draft', filed_at TEXT, created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS custom_field (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, entity TEXT NOT NULL,
        label TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'text', required INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0
      );`,
      `CREATE TABLE IF NOT EXISTS note (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, title TEXT NOT NULL,
        body TEXT, pinned INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS notification (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, kind TEXT NOT NULL,
        title TEXT NOT NULL, body TEXT, read_at TEXT, created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS journal_entry (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, day TEXT NOT NULL,
        memo TEXT, debit_minor INTEGER NOT NULL DEFAULT 0, credit_minor INTEGER NOT NULL DEFAULT 0,
        account TEXT, created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS asset (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL, name TEXT NOT NULL,
        cost_minor INTEGER NOT NULL DEFAULT 0, purchased_at TEXT, salvage_minor INTEGER NOT NULL DEFAULT 0,
        life_months INTEGER NOT NULL DEFAULT 60, note TEXT, created_at TEXT NOT NULL
      );`,

      // indexes for the new hot paths
      `CREATE INDEX IF NOT EXISTS idx_purchase_supplier ON purchase_order(supplier_id);`,
      `CREATE INDEX IF NOT EXISTS idx_document_kind ON document(business_id, kind, status);`,
      `CREATE INDEX IF NOT EXISTS idx_stockmove_product ON stock_movement(product_id, created_at);`,
      `CREATE INDEX IF NOT EXISTS idx_batch_expiry ON batch(expiry_at);`,
      `CREATE INDEX IF NOT EXISTS idx_attendance_staff ON attendance(staff_id, day);`,
    ],
  },

  {
    // v6 — the surfaces that were listed as "not built" but need real tables:
    // services (non-stock lines), cash and bank float, distributor ledgers,
    // per-staff permissions, and a place registry so transfers can leave one
    // shop and land in another.
    version: 6,
    statements: [
      // A service is a catalogue line you sell but never hold stock of:
      // a haircut, a repair, a delivery charge. Reusing `product` would have
      // meant every stock query needing a "not a service" filter, and one
      // forgotten filter would invent inventory that never existed.
      `CREATE TABLE IF NOT EXISTS service (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL,
        name TEXT NOT NULL, price_minor INTEGER NOT NULL DEFAULT 0,
        vat_rate_bp INTEGER NOT NULL DEFAULT 0, unit TEXT NOT NULL DEFAULT 'job',
        notes TEXT, active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );`,

      // Cash and bank float. One row per movement; the balance is derived by
      // summing movements rather than stored, so it cannot drift.
      `CREATE TABLE IF NOT EXISTS cash_account (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL,
        name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'cash',
        opening_minor INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );`,
      `CREATE TABLE IF NOT EXISTS cash_movement (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL,
        account_id TEXT NOT NULL, direction TEXT NOT NULL,
        amount_minor INTEGER NOT NULL, reason TEXT, ref TEXT,
        created_at TEXT NOT NULL
      );`,

      // A distributor is a customer who buys at wholesale: a different price
      // level and a credit ceiling, not a different table shape.
      `CREATE TABLE IF NOT EXISTS distributor (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL,
        name TEXT NOT NULL, phone TEXT, address TEXT,
        price_list_id TEXT, credit_limit_minor INTEGER NOT NULL DEFAULT 0,
        notes TEXT, active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );`,

      // Per-staff permission grants. `staff.permissions` already holds a JSON
      // blob but nothing reads it; this table is the queryable form.
      `CREATE TABLE IF NOT EXISTS staff_permission (
        id TEXT PRIMARY KEY NOT NULL, staff_id TEXT NOT NULL,
        permission TEXT NOT NULL, granted INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );`,

      // Places a stock transfer can move between: a shop, a van, a shelf.
      `CREATE TABLE IF NOT EXISTS place (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL,
        name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'shop', active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );`,

      // Approvals: a staff action that a second person must sign off.
      `CREATE TABLE IF NOT EXISTS approval (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL,
        kind TEXT NOT NULL, entity_id TEXT, amount_minor INTEGER,
        summary TEXT, status TEXT NOT NULL DEFAULT 'pending',
        requested_by TEXT, decided_by TEXT, decided_at TEXT,
        created_at TEXT NOT NULL
      );`,

      `CREATE INDEX IF NOT EXISTS idx_cashmov_account ON cash_movement(account_id, created_at);`
      ,`CREATE INDEX IF NOT EXISTS idx_service_business ON service(business_id, active);`
      ,`CREATE INDEX IF NOT EXISTS idx_approval_status ON approval(business_id, status);`
      ,`CREATE INDEX IF NOT EXISTS idx_distributor_business ON distributor(business_id, active);`
    ],
  },
  {
    // v7 — reconciling against a bank statement, and moving a balance from one
    // party to another. Both were listed as separate screens; both are real and
    // both need somewhere to put their rows.
    version: 7,
    statements: [
      // One line from a bank or cash statement, with the cash_movement it was
      // matched to. matched_movement_id stays NULL until a human or an exact
      // amount match pairs them, so an unmatched line is visible rather than
      // silently assumed correct.
      `CREATE TABLE IF NOT EXISTS statement_line (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL,
        account_id TEXT NOT NULL, on_date TEXT NOT NULL,
        description TEXT, amount_minor INTEGER NOT NULL,
        matched_movement_id TEXT, created_at TEXT NOT NULL
      );`,

      // A balance moved between two parties: supplier debt paid out of a
      // customer's advance, say. Recording it stops the two ledgers from each
      // claiming the money was settled in cash.
      `CREATE TABLE IF NOT EXISTS party_transfer (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL,
        from_type TEXT NOT NULL, from_id TEXT NOT NULL,
        to_type TEXT NOT NULL, to_id TEXT NOT NULL,
        amount_minor INTEGER NOT NULL, note TEXT, created_at TEXT NOT NULL
      );`,

      // bill_prefix was written as 'AR' from the first migration but never
      // read by anything. Now that it names the invoice series, a shop with
      // INV-0042 must not suddenly be handed AR-0001.
      `UPDATE business SET bill_prefix = 'INV' WHERE bill_prefix = 'AR';`,

      // The end-of-day count: what was in the till against what the books say
      // should be. difference_minor is stored rather than recomputed, so a
      // closed day keeps the figure it was actually closed on even if a late
      // sale is edited afterwards.
      `CREATE TABLE IF NOT EXISTS day_closing (
        id TEXT PRIMARY KEY NOT NULL, business_id TEXT NOT NULL,
        day TEXT NOT NULL, counted_minor INTEGER NOT NULL DEFAULT 0,
        expected_minor INTEGER NOT NULL DEFAULT 0,
        difference_minor INTEGER NOT NULL DEFAULT 0,
        note TEXT, closed_by TEXT, created_at TEXT NOT NULL
      );`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_dayclosing_unique ON day_closing(business_id, day);`,

      `CREATE INDEX IF NOT EXISTS idx_statement_account ON statement_line(account_id, on_date);`,
      `CREATE INDEX IF NOT EXISTS idx_partytransfer_business ON party_transfer(business_id, created_at);`,
    ],
  },
];
