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
    './payment-in.tsx': ('Billing & sales', 'full', '/cash-bank (money in)'),
    './payment-out.tsx': ('Billing & sales', 'full', '/cash-bank (money out)'),
    './cash-bank.tsx': ('Billing & sales', 'full', '/cash-bank'),
    './held-sales.tsx':            ('Billing & sales', 'full',    '/held'),
    './return/[id].tsx':           ('Billing & sales', 'partial', '/sale/[id] (return action)'),
    './first-sale.tsx':            ('Billing & sales', 'partial', '/onboarding'),
    './scan.tsx':                  ('Billing & sales', 'full', '/scan (standalone barcode lookup)'),
    './expenses.tsx':              ('Billing & sales', 'full',    '/expenses'),
    './expense-form.tsx':          ('Billing & sales', 'partial', '/expenses (inline form)'),
    './sale/[id].tsx':             ('Billing & sales', 'full',    '/sale/[id]'),

    # -------------------------------------------------------- catalogue/stock
    './(tabs)/products.tsx':       ('Catalogue & stock', 'full',    '/(tabs)/products'),
    './product/[id].tsx':          ('Catalogue & stock', 'full',    '/product/[id]'),
    './add-product.tsx':           ('Catalogue & stock', 'full',    '/product/new (create mode)'),
    './inventory.tsx':             ('Catalogue & stock', 'full',    '/inventory'),
    './low-stock.tsx':             ('Catalogue & stock', 'full',    '/low-stock'),
    './catalog.tsx':               ('Catalogue & stock', 'full', '/catalogue (shop-wide table with margins)'),
    './item-library.tsx':          ('Catalogue & stock', 'full', '/catalogue (all products, search + filters)'),
    './categories.tsx':            ('Catalogue & stock', 'full', '/categories (full CRUD, safe delete)'),
    './set-prices.tsx':            ('Catalogue & stock', 'partial', '/product/[id] (per-product price edit)'),
    './bulk-edit.tsx': ('Catalogue & stock', 'full', '/bulk-edit'),
    './stock-history.tsx':         ('Catalogue & stock', 'partial', '/product/[id] (movements)'),
    './stock-value.tsx':           ('Catalogue & stock', 'partial', '/reports (stock valuation)'),
    './stock-transfer.tsx': ('Catalogue & stock', 'full', '/transfers'),
    './stocktake.tsx': ('Catalogue & stock', 'full', '/stocktake'),
    './stocktake-new.tsx': ('Catalogue & stock', 'full', '/stocktake'),
    './expiry.tsx': ('Catalogue & stock', 'full', '/expiry'),
    './serials.tsx': ('Catalogue & stock', 'full', '/serials'),
    './wastage.tsx': ('Catalogue & stock', 'full', '/wastage'),
    './restock-list.tsx':          ('Catalogue & stock', 'partial', '/low-stock restock'),
    './recycle-bin.tsx': ('Catalogue & stock', 'full', '/recycle-bin'),
    './services.tsx': ('Catalogue & stock', 'full', '/services'),

    # ------------------------------------------------------------ customers
    './customers.tsx':             ('Customers & dues', 'full',    '/(tabs)/customers'),
    './customer-reminders.tsx':    ('Customers & dues', 'partial', '/dues (reminder button)'),
    './statement.tsx':             ('Customers & dues', 'partial', '/customer/[id] history'),
    './loyalty.tsx': ('Customers & dues', 'full', '/loyalty'),
    './offers.tsx': ('Customers & dues', 'full', '/offers'),
    './offer-edit.tsx': ('Customers & dues', 'full', '/offers'),
    './distributors.tsx': ('Customers & dues', 'full', '/distributors'),
    './distributor-order.tsx': ('Customers & dues', 'full', '/distributor-order'),

    # ----------------------------------------------------------- purchasing
    './suppliers.tsx': ('Purchasing', 'full', '/suppliers'),
    './supplier/[id].tsx': ('Purchasing', 'full', '/supplier/[id] (with supplier payments)'),
    './supplier-form.tsx': ('Purchasing', 'full', '/supplier/new'),
    './purchase-orders.tsx': ('Purchasing', 'full', '/purchases'),
    './purchase-order-new.tsx': ('Purchasing', 'full', '/purchase/new'),
    './purchase-order/[id].tsx': ('Purchasing', 'full', '/purchase/[id]'),
    './purchase-return.tsx': ('Purchasing', 'full', '/purchase-return'),
    './receive-stock.tsx': ('Purchasing', 'full', '/purchase/[id] (receiving)'),
    './receive-stock-new.tsx': ('Purchasing', 'full', '/purchase/new (receiving)'),
    './pay-claims.tsx':            ('Purchasing', 'partial', '/supplier/[id] (payments, no claim workflow)'),
    './purchase-link.tsx':         ('Purchasing', 'full', '/purchase-link (order as shareable text)'),

    # ------------------------------------------------------------ documents
    './estimates.tsx': ('Documents', 'full', '/documents?kind=estimate'),
    './estimate/[id].tsx': ('Documents', 'full', '/document/[id]'),
    './challans.tsx': ('Documents', 'full', '/documents?kind=challan'),
    './challan/[id].tsx': ('Documents', 'full', '/document/[id]'),
    './invoices.tsx': ('Documents', 'full', '/documents?kind=invoice'),
    './invoice-new.tsx': ('Documents', 'full', '/document/new'),
    './recurring.tsx': ('Documents', 'full', '/recurring'),
    './recurring-new.tsx': ('Documents', 'full', '/recurring'),
    './recurring/[id].tsx': ('Documents', 'full', '/recurring'),
    './note/[id].tsx': ('Documents', 'full', '/notes'),
    './closing/[id].tsx':          ('Documents', 'full', '/closing/[id] (count vs books, difference kept)'),
    './export-all.tsx':            ('Documents', 'partial', '/backup JSON'),

    # ------------------------------------------------------------- reporting
    './reports.tsx':               ('Reports & accounting', 'full',    '/reports'),
    './ledger.tsx': ('Reports & accounting', 'full', '/accounting (journal tab)'),
    './journal-form.tsx': ('Reports & accounting', 'full', '/accounting (journal)'),
    './profit-loss.tsx': ('Reports & accounting', 'full', '/accounting (P&L tab)'),
    './party-reports.tsx': ('Reports & accounting', 'full', '/party-reports'),
    './party-transfer.tsx':        ('Reports & accounting', 'full',    '/party-transfer (contra settlement)'),
    './bank-rec.tsx':              ('Reports & accounting', 'full',    '/bank-rec (statement vs books)'),
    './books.tsx': ('Reports & accounting', 'full', '/books'),
    './asset-form.tsx': ('Reports & accounting', 'full', '/accounting (assets)'),
    './tds.tsx': ('Reports & accounting', 'partial', '/tax (income-tax period)'),
    './vat-return.tsx': ('Reports & accounting', 'full', '/tax'),
    './close-year.tsx': ('Reports & accounting', 'full', '/close-year'),

    # ------------------------------------------------------- tax/e-invoicing
    './gst-check.tsx':             ('Tax / e-invoicing', 'none', 'not-on-device?group=eInvoice — tax excluded by request'),
    './gst-api.tsx':               ('Tax / e-invoicing', 'none', 'not-on-device?group=eInvoice — tax excluded by request'),
    './gstr2b.tsx':                ('Tax / e-invoicing', 'none', 'not-on-device?group=eInvoice — tax excluded by request'),
    './myinvois.tsx':              ('Tax / e-invoicing', 'none', 'not-on-device?group=eInvoice — tax excluded by request'),
    './zatca.tsx':                 ('Tax / e-invoicing', 'none', 'not-on-device?group=eInvoice — tax excluded by request'),
    './e-docs.tsx':                ('Tax / e-invoicing', 'none', 'not-on-device?group=eInvoice — tax excluded by request'),

    # ------------------------------------------------------------- printing
    './print-kit.tsx': ('Printing & hardware', 'full', '/printer + /templates'),
    './print-kit/[id].tsx': ('Printing & hardware', 'full', '/printer + /templates'),
    './print-kit-brand.tsx': ('Printing & hardware', 'full', '/settings (branding) + /printer'),
    './print-labels.tsx':          ('Printing & hardware', 'full',   '/labels (sheets + A4, PDF check before a run)'),
    './hardware.tsx': ('Printing & hardware', 'full', '/hardware'),
    './hardware-printer.tsx':      ('Printing & hardware', 'full', '/printer (Bluetooth ESC/POS) + /hardware-printer'),
    './hardware-scale.tsx':        ('Printing & hardware', 'full', '/hardware-scale'),
    './hardware-scanner.tsx':      ('Printing & hardware', 'full', '/scan (camera lookup, plus bill scanning)'),
    './hardware-scanner-advanced.tsx': ('Printing & hardware', 'full',   '/scanner-settings (format selection)'),
    './templates.tsx': ('Printing & hardware', 'full', '/printer (ESC/POS layout) + /templates'),

    # ---------------------------------------------------------- staff/access
    './staff.tsx': ('Staff & access', 'full', '/staff'),
    './staff-attendance.tsx': ('Staff & access', 'full', '/staff attendance'),
    './app-lock.tsx': ('Staff & access', 'full', '/lock (PIN gate, not encryption)'),
    './login.tsx': ('Staff & access', 'full', '/login'),
    './auth/email.tsx':            ('Staff & access', 'none', 'not-on-device?group=link — staff PIN login works offline'),
    './approvals.tsx': ('Staff & access', 'full', '/approvals'),

    # ------------------------------------------------------------- settings
    './settings.tsx':              ('Business & settings', 'full',    '/settings'),
    './settings-business.tsx':     ('Business & settings', 'partial', '/settings (business block)'),
    './settings-tax.tsx': ('Business & settings', 'full', '/tax + /settings'),
    './settings-invoice.tsx': ('Business & settings', 'full', '/templates'),
    './settings-receipt.tsx': ('Business & settings', 'full', '/templates'),
    './settings-payments.tsx': ('Business & settings', 'full', '/settings-payments'),
    './settings-billing.tsx':      ('Business & settings', 'full',    '/settings-billing'),
    './settings-fields.tsx': ('Business & settings', 'full', '/custom-fields'),
    './settings-places.tsx': ('Business & settings', 'full', '/settings-places'),
    './settings-price-lists.tsx': ('Business & settings', 'full', '/price-lists'),
    './settings-whatsapp.tsx':     ('Business & settings', 'partial', '/settings (share sheet, no templates)'),
    './shop-location.tsx':         ('Business & settings', 'full',    '/shop-location (paste coordinates, landmark)'),
    './businesses.tsx':            ('Business & settings', 'full',    '/shops (switch, add, remove, isolated data)'),
    './language.tsx':              ('Business & settings', 'full',    '/settings (language chips)'),
    './backup.tsx':                ('Business & settings', 'full',    '/backup'),
    './import.tsx':                ('Business & settings', 'full',    '/import'),
    './import-file.tsx':           ('Business & settings', 'full',    '/import CSV'),
    './import-excel.tsx':          ('Business & settings', 'partial', '/import (CSV only, not XLSX)'),

    # --------------------------------------------------------- integrations
    './sync.tsx':                  ('Integrations & cloud', 'none', 'not-on-device?group=cloud — no server ships with the app'),
    './import-sheets.tsx':         ('Integrations & cloud', 'none', 'not-on-device?group=imports — CSV import does this'),
    './import-amazon.tsx':         ('Integrations & cloud', 'none', 'not-on-device?group=imports — CSV import does this'),
    './import-shopify.tsx':        ('Integrations & cloud', 'none', 'not-on-device?group=imports — CSV import does this'),
    './import-woo.tsx':            ('Integrations & cloud', 'none', 'not-on-device?group=imports — CSV import does this'),
    './store-connect.tsx':         ('Integrations & cloud', 'none', 'not-on-device?group=imports — needs provider OAuth'),
    './online-orders.tsx':         ('Integrations & cloud', 'none', 'not-on-device?group=cloud — no server'),
    './join/[token].tsx':          ('Integrations & cloud', 'none', 'not-on-device?group=link — staff PIN login works offline'),
    './ca-access.tsx':             ('Integrations & cloud', 'none', 'not-on-device?group=cloud — export CSV instead'),
    './send-to-ca.tsx':            ('Integrations & cloud', 'none', 'not-on-device?group=cloud — export CSV instead'),
    './notifications.tsx': ('Integrations & cloud', 'full', '/notifications'),
    './alerts.tsx': ('Integrations & cloud', 'full', '/notifications'),

    # ------------------------------------------------------------- misc
    './pro.tsx':                   ('Commercial & misc', 'none', 'not-on-device?group=commercial — nothing is held back'),
    './subscription.tsx':          ('Commercial & misc', 'none', 'not-on-device?group=commercial — no paid tier'),
    './addon.tsx':                 ('Commercial & misc', 'none', 'not-on-device?group=commercial — no paid tier'),
    './refer.tsx':                 ('Commercial & misc', 'none', 'not-on-device?group=commercial — no referral scheme'),
    './account.tsx':               ('Commercial & misc', 'none', 'not-on-device?group=commercial — profile is on this phone'),
    './greetings.tsx':             ('Commercial & misc', 'full', '/greetings (custom line on the home screen)'),
    './help.tsx': ('Commercial & misc', 'full', '/help'),
    './support.tsx':               ('Commercial & misc', 'full', '/support (shop support contact + diagnostics)'),
    './soon.tsx':                  ('Commercial & misc', 'full', '/not-on-device?group=soon'),
    './diagnostics.tsx': ('Commercial & misc', 'full', '/diagnostics'),
    './onboarding.tsx':            ('Commercial & misc', 'full', '/onboarding'),
    './(tabs)/more.tsx':           ('Commercial & misc', 'full', '/(tabs)/more'),
    './activity-log.tsx': ('Commercial & misc', 'full', '/activity'),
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
