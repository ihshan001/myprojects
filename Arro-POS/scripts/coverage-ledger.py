"""
Builds the Khazana 3.7.0 -> Arro POS coverage ledger.

Every one of the 146 reference screens gets exactly one status, so the totals
always add up to the route count. Run from the repo root:

    python3 scripts/coverage-ledger.py
"""

# status: full | partial | none
# "full"    = a working Arro screen covers the job
# "partial" = the job is possible but through another screen, with less depth
# "none"    = not implemented

COVERAGE = {
    # ---------------------------------------------------------------- billing
    './(tabs)/index.tsx':          ('Billing & sales', 'full',    '/ (home: today, quick actions)'),
    './(tabs)/sales.tsx':          ('Billing & sales', 'partial', '/day-book + /reports'),
    './cart.tsx':                  ('Billing & sales', 'full',    '/cart'),
    './day-book.tsx':              ('Billing & sales', 'full',    '/day-book'),
    './day-sale.tsx':              ('Billing & sales', 'partial', '/day-book date filter'),
    './dues.tsx':                  ('Billing & sales', 'full',    '/dues'),
    './close-day.tsx':             ('Billing & sales', 'partial', '/day-book summary (no printed Z-report)'),
    './payment-in.tsx':            ('Billing & sales', 'none',    ''),
    './payment-out.tsx':           ('Billing & sales', 'none',    ''),
    './cash-bank.tsx':             ('Billing & sales', 'none',    ''),
    './held-sales.tsx':            ('Billing & sales', 'full',    '/held'),
    './return/[id].tsx':           ('Billing & sales', 'partial', 'return action on /sale/[id]'),
    './first-sale.tsx':            ('Billing & sales', 'partial', '/onboarding'),
    './scan.tsx':                  ('Billing & sales', 'partial', 'scanner inside the bill screen'),
    './expenses.tsx':              ('Billing & sales', 'full',    '/expenses'),
    './expense-form.tsx':          ('Billing & sales', 'partial', 'inline form on /expenses'),
    './sale/[id].tsx':             ('Billing & sales', 'full',    '/sale/[id]'),

    # -------------------------------------------------------- catalogue/stock
    './(tabs)/products.tsx':       ('Catalogue & stock', 'full',    '/(tabs)/products'),
    './product/[id].tsx':          ('Catalogue & stock', 'full',    '/product/[id]'),
    './add-product.tsx':           ('Catalogue & stock', 'full',    '/product/new (create mode)'),
    './inventory.tsx':             ('Catalogue & stock', 'full',    '/inventory'),
    './low-stock.tsx':             ('Catalogue & stock', 'full',    '/low-stock'),
    './catalog.tsx':               ('Catalogue & stock', 'partial', 'product list only'),
    './item-library.tsx':          ('Catalogue & stock', 'partial', 'product list only'),
    './categories.tsx':            ('Catalogue & stock', 'partial', 'category per product, no manager screen'),
    './set-prices.tsx':            ('Catalogue & stock', 'partial', 'per-product price edit'),
    './bulk-edit.tsx':             ('Catalogue & stock', 'none',    ''),
    './stock-history.tsx':         ('Catalogue & stock', 'partial', 'movements on /product/[id]'),
    './stock-value.tsx':           ('Catalogue & stock', 'partial', 'stock valuation in /reports'),
    './stock-transfer.tsx':        ('Catalogue & stock', 'none',    ''),
    './stocktake.tsx':             ('Catalogue & stock', 'none',    ''),
    './stocktake-new.tsx':         ('Catalogue & stock', 'none',    ''),
    './expiry.tsx':                ('Catalogue & stock', 'none',    'no batch/expiry tracking'),
    './serials.tsx':               ('Catalogue & stock', 'none',    ''),
    './wastage.tsx':               ('Catalogue & stock', 'none',    ''),
    './restock-list.tsx':          ('Catalogue & stock', 'partial', '/low-stock restock'),
    './recycle-bin.tsx':           ('Catalogue & stock', 'none',    'soft delete exists, no restore UI'),
    './services.tsx':              ('Catalogue & stock', 'none',    ''),

    # ------------------------------------------------------------ customers
    './customers.tsx':             ('Customers & dues', 'full',    '/(tabs)/customers'),
    './customer-reminders.tsx':    ('Customers & dues', 'partial', 'reminder button on /dues'),
    './statement.tsx':             ('Customers & dues', 'partial', '/customer/[id] history'),
    './loyalty.tsx':               ('Customers & dues', 'none',    'schema column only'),
    './offers.tsx':                ('Customers & dues', 'none',    ''),
    './offer-edit.tsx':            ('Customers & dues', 'none',    ''),
    './distributors.tsx':          ('Customers & dues', 'none',    ''),
    './distributor-order.tsx':     ('Customers & dues', 'none',    ''),

    # ----------------------------------------------------------- purchasing
    './suppliers.tsx':             ('Purchasing', 'none', 'table in schema, no UI'),
    './supplier/[id].tsx':         ('Purchasing', 'none', ''),
    './supplier-form.tsx':         ('Purchasing', 'none', ''),
    './purchase-orders.tsx':       ('Purchasing', 'none', ''),
    './purchase-order-new.tsx':    ('Purchasing', 'none', ''),
    './purchase-order/[id].tsx':   ('Purchasing', 'none', ''),
    './purchase-return.tsx':       ('Purchasing', 'none', ''),
    './receive-stock.tsx':         ('Purchasing', 'none', ''),
    './receive-stock-new.tsx':     ('Purchasing', 'none', ''),
    './pay-claims.tsx':            ('Purchasing', 'none', ''),
    './purchase-link.tsx':         ('Purchasing', 'none', ''),

    # ------------------------------------------------------------ documents
    './estimates.tsx':             ('Documents', 'none', 'status exists, no screen'),
    './estimate/[id].tsx':         ('Documents', 'none', ''),
    './challans.tsx':              ('Documents', 'none', ''),
    './challan/[id].tsx':          ('Documents', 'none', ''),
    './invoices.tsx':              ('Documents', 'none', ''),
    './invoice-new.tsx':           ('Documents', 'none', ''),
    './recurring.tsx':             ('Documents', 'none', ''),
    './recurring-new.tsx':         ('Documents', 'none', ''),
    './recurring/[id].tsx':        ('Documents', 'none', ''),
    './note/[id].tsx':             ('Documents', 'partial', 'bill note field'),
    './closing/[id].tsx':          ('Documents', 'none', ''),
    './export-all.tsx':            ('Documents', 'partial', '/backup JSON'),

    # ------------------------------------------------------------- reporting
    './reports.tsx':               ('Reports & accounting', 'full',    '/reports'),
    './ledger.tsx':                ('Reports & accounting', 'none',    ''),
    './journal-form.tsx':          ('Reports & accounting', 'none',    ''),
    './profit-loss.tsx':           ('Reports & accounting', 'partial', 'revenue in /reports, no P&L'),
    './party-reports.tsx':         ('Reports & accounting', 'none',    ''),
    './party-transfer.tsx':        ('Reports & accounting', 'none',    ''),
    './bank-rec.tsx':              ('Reports & accounting', 'none',    ''),
    './books.tsx':                 ('Reports & accounting', 'none',    ''),
    './asset-form.tsx':            ('Reports & accounting', 'none',    ''),
    './tds.tsx':                   ('Reports & accounting', 'none',    ''),
    './vat-return.tsx':            ('Reports & accounting', 'partial', 'VAT lines in /reports'),
    './close-year.tsx':            ('Reports & accounting', 'none',    ''),

    # ------------------------------------------------------- tax/e-invoicing
    './gst-check.tsx':             ('Tax / e-invoicing', 'none', 'Sri Lanka locale: no GST filing'),
    './gst-api.tsx':               ('Tax / e-invoicing', 'none', ''),
    './gstr2b.tsx':                ('Tax / e-invoicing', 'none', ''),
    './myinvois.tsx':              ('Tax / e-invoicing', 'none', 'Malaysia e-invoice, out of scope'),
    './zatca.tsx':                 ('Tax / e-invoicing', 'none', 'Saudi e-invoice, out of scope'),
    './e-docs.tsx':                ('Tax / e-invoicing', 'none', ''),

    # ------------------------------------------------------------- printing
    './print-kit.tsx':             ('Printing & hardware', 'none', 'no ESC/POS Bluetooth'),
    './print-kit/[id].tsx':        ('Printing & hardware', 'none', ''),
    './print-kit-brand.tsx':       ('Printing & hardware', 'none', ''),
    './print-labels.tsx':          ('Printing & hardware', 'none', ''),
    './hardware.tsx':              ('Printing & hardware', 'none', ''),
    './hardware-printer.tsx':      ('Printing & hardware', 'none', ''),
    './hardware-scale.tsx':        ('Printing & hardware', 'none', ''),
    './hardware-scanner.tsx':      ('Printing & hardware', 'partial', 'camera scanner in-app'),
    './hardware-scanner-advanced.tsx': ('Printing & hardware', 'none', ''),
    './templates.tsx':             ('Printing & hardware', 'none', 'one fixed receipt layout'),

    # ---------------------------------------------------------- staff/access
    './staff.tsx':                 ('Staff & access', 'none', 'single operator'),
    './staff-attendance.tsx':      ('Staff & access', 'none', ''),
    './app-lock.tsx':              ('Staff & access', 'none', ''),
    './login.tsx':                 ('Staff & access', 'none', 'offline-first, no account'),
    './auth/email.tsx':            ('Staff & access', 'none', ''),
    './approvals.tsx':             ('Staff & access', 'none', ''),

    # ------------------------------------------------------------- settings
    './settings.tsx':              ('Business & settings', 'full',    '/settings'),
    './settings-business.tsx':     ('Business & settings', 'partial', 'business block in /settings'),
    './settings-tax.tsx':          ('Business & settings', 'partial', 'VAT block in /settings'),
    './settings-invoice.tsx':      ('Business & settings', 'partial', 'receipt block in /settings'),
    './settings-receipt.tsx':      ('Business & settings', 'partial', 'receipt width in /settings'),
    './settings-payments.tsx':     ('Business & settings', 'none',    ''),
    './settings-billing.tsx':      ('Business & settings', 'none',    ''),
    './settings-fields.tsx':       ('Business & settings', 'none',    ''),
    './settings-places.tsx':       ('Business & settings', 'none',    ''),
    './settings-price-lists.tsx':  ('Business & settings', 'none',    ''),
    './settings-whatsapp.tsx':     ('Business & settings', 'partial', 'share sheet, no templates'),
    './shop-location.tsx':         ('Business & settings', 'none',    ''),
    './businesses.tsx':            ('Business & settings', 'none',    'single business'),
    './language.tsx':              ('Business & settings', 'full',    'language chips in /settings'),
    './backup.tsx':                ('Business & settings', 'full',    '/backup'),
    './import.tsx':                ('Business & settings', 'full',    '/import'),
    './import-file.tsx':           ('Business & settings', 'full',    '/import CSV'),
    './import-excel.tsx':          ('Business & settings', 'partial', 'CSV only, not XLSX'),

    # --------------------------------------------------------- integrations
    './sync.tsx':                  ('Integrations & cloud', 'none', 'offline by design'),
    './import-sheets.tsx':         ('Integrations & cloud', 'none', 'Google Sheets unused'),
    './import-amazon.tsx':         ('Integrations & cloud', 'none', ''),
    './import-shopify.tsx':        ('Integrations & cloud', 'none', ''),
    './import-woo.tsx':            ('Integrations & cloud', 'none', ''),
    './store-connect.tsx':         ('Integrations & cloud', 'none', ''),
    './online-orders.tsx':         ('Integrations & cloud', 'none', ''),
    './join/[token].tsx':          ('Integrations & cloud', 'none', ''),
    './ca-access.tsx':             ('Integrations & cloud', 'none', ''),
    './send-to-ca.tsx':            ('Integrations & cloud', 'none', ''),
    './notifications.tsx':         ('Integrations & cloud', 'none', ''),
    './alerts.tsx':                ('Integrations & cloud', 'partial', 'low-stock badge on home'),

    # ------------------------------------------------------------- misc
    './pro.tsx':                   ('Commercial & misc', 'none', ''),
    './subscription.tsx':          ('Commercial & misc', 'none', ''),
    './addon.tsx':                 ('Commercial & misc', 'none', ''),
    './refer.tsx':                 ('Commercial & misc', 'none', ''),
    './account.tsx':               ('Commercial & misc', 'none', ''),
    './greetings.tsx':             ('Commercial & misc', 'none', ''),
    './help.tsx':                  ('Commercial & misc', 'none', ''),
    './support.tsx':               ('Commercial & misc', 'none', ''),
    './soon.tsx':                  ('Commercial & misc', 'none', ''),
    './diagnostics.tsx':           ('Commercial & misc', 'none', ''),
    './onboarding.tsx':            ('Commercial & misc', 'full', '/onboarding'),
    './(tabs)/more.tsx':           ('Commercial & misc', 'full', '/(tabs)/more'),
    './activity-log.tsx':          ('Commercial & misc', 'full', '/activity'),
}

ORDER = [
    'Billing & sales', 'Catalogue & stock', 'Customers & dues', 'Purchasing',
    'Documents', 'Reports & accounting', 'Tax / e-invoicing', 'Printing & hardware',
    'Staff & access', 'Business & settings', 'Integrations & cloud', 'Commercial & misc',
]


def main() -> None:
    ref = [l.strip() for l in open('routes-apk.txt') if l.strip()]
    ref = [r for r in ref if not r.endswith('_layout.tsx')]
    missing = [r for r in ref if r not in COVERAGE]
    extra = [r for r in COVERAGE if r not in ref]
    assert not missing, f'unmapped reference screens: {missing}'
    assert not extra, f'mapped screens not in reference: {extra}'

    print('| Area | Reference | Built | Partial | Not built |')
    print('| --- | ---: | ---: | ---: | ---: |')
    tot = [0, 0, 0, 0]
    for area in ORDER:
        rows = [v for v in COVERAGE.values() if v[0] == area]
        full = sum(1 for _, s, _ in rows if s == 'full')
        part = sum(1 for _, s, _ in rows if s == 'partial')
        none = len(rows) - full - part
        print(f'| {area} | {len(rows)} | {full} | {part} | {none} |')
        for i, n in enumerate((len(rows), full, part, none)):
            tot[i] += n
    print(f'| **Total** | **{tot[0]}** | **{tot[1]}** | **{tot[2]}** | **{tot[3]}** |')


if __name__ == '__main__':
    main()
