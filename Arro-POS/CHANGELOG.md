# Changelog

All notable changes to Arro POS. Format follows Keep a Changelog; versions follow
SemVer. Every milestone ships code + tests + docs together.

## [1.0.1] — 2026-11-30

Audit fixes found by re-reading the shipped code rather than trusting the
compiler. No schema changes; existing databases are unaffected.

### Fixed
- **Cash rounding was unreachable.** `payment.tsx` computed a rounded total from
  a state flag that no control ever set, so the feature advertised in 1.0.0
  could never be switched on. There is now a visible toggle on the cash card;
  it rounds the amount *handed over* up to the next Rs 5 and returns the
  surplus as change. The bill total is never altered, so the sale always
  settles in full and the till never records a phantom customer balance.
  Added `roundCashUp()` in `src/core/cart.ts` with unit tests.
- **Arabic had no right-to-left layout on web.** `initI18n` deliberately
  skipped `I18nManager` on web but set nothing in its place, so the web build
  rendered Arabic text left-to-right. The document `dir`/`lang` are now set on
  web; native keeps the existing `I18nManager` path.

- **Restore could destroy all data.** `app/backup.tsx` cleared every table and
  re-opened the connection *before* inserting a single row, and did the inserts
  outside a transaction (the schema has no foreign keys). One malformed or
  truncated row therefore emptied the shop with no way back — verified against
  a real SQLite database before fixing. Restore now validates the whole file
  (format, version, table names, column names, no nested values) while the
  existing data is still untouched, then deletes and re-inserts inside one
  transaction, so any failure rolls back to the previous contents. The logic
  moved out of the screen into `src/db/backup.ts` with 5 tests, including the
  rollback case.

- **CSV import was not all-or-nothing.** The screen saved each product in its
  own transaction, so a failure on row 50 left 49 rows imported — the opposite
  of what the changelog and UI promised. The whole batch now runs in one
  transaction, and a failed import reports the error instead of silently
  stopping with a spinner reset.

### Docs — corrected scope claims
Three claims in the shipped docs were false and are now fixed:
- README and CHANGELOG said "feature parity with Khazana". The reference has
  146 screens; Arro POS has 22 built, 28 partial, 96 not built. Both now say so.
- The changelog advertised "estimate/quote saving" in the cart. The `estimate`
  value exists in `SaleStatus` and is filtered out of reports, but no screen
  ever creates one. The claim is removed.
- `docs/reference-analysis.md` §3.2 is now a generated, screen-by-screen ledger
  (`scripts/coverage-ledger.py`) whose totals must equal the route count, and
  §7 replaces the "same app" table with a per-dimension reality check.

`scripts/check-coverage.mjs` runs in `npm run check` and fails if the documented
numbers drift from the ledger.

### Changed
- Dead code removed across 30 files: 28 unused import specifiers, 6 unused
  locals, 2 unused type aliases and 2 unused helpers. `noUnusedLocals` is now
  enabled in `tsconfig.json` so this cannot regress. Added
  `scripts/clean-unused.mjs` to automate the import half of that pass.
- Test count 44 → 51 (rounding, backup safety, batch rollback).

## [1.0.0] — 2026-11-30

First release: a fully offline point-of-sale for Sri Lankan shops, built as an
independent re-implementation of the reference POS app's billing workflow under
a new brand, with LKR as the default currency.

**Scope, stated plainly:** of the reference's 146 screens, 22 are implemented,
28 are covered by a different screen with less depth, and 96 are not built. This
is a counter, not a clone — see `docs/reference-analysis.md` §3 for the ledger.

### Added — billing
- Live bill screen with product search, barcode scan (expo-camera), category
  chips, quantity step, per-line discount, line notes and price override.
- Cart screen with bill-level discount, extra charges and customer attach.
- Payment screen: cash, card, QR/LankaQR, bank transfer and credit, with split
  payments, tendered amount and change display.
- Hold & recall of parked bills, persisted across restarts.
- Sale detail with reprint, return (partial quantities) and void.

### Added — catalogue & stock
- Products CRUD with unit (pcs/kg/g/ml/l/…), VAT rate and mode per product,
  cost price, low-stock threshold, photo, barcode and SKU.
- Categories; quick stock adjust (+/−) directly from the product list.
- Stock movements ledger with reason, reference and note; low-stock screen with
  one-tap restock.
- CSV product import (paste rows or pick a file) with preview, validation and
  all-or-nothing commit.

### Added — customers & dues
- Customer records with credit limit, balance, notes and phone.
- Dues hero: total owed, ageing buckets (current / 1–7 / 8–30 / 30+ days),
  oldest bill, per-customer breakdown and settle sheet.
- Customer statement ledger (bills and payments interleaved) and one-tap
  WhatsApp reminder pre-filled in the app language.

### Added — money & reporting
- Day book: collections by payment method, credit given, refunds, expenses and
  net cash expected in the drawer; expense capture with categories.
- Reports: daily sales trend, top products, gross and net profit with margin,
  VAT summary by rate, stock valuation.
- All arithmetic on integer minor units; VAT in basis points.

### Added — receipts
- One receipt model rendered as 58 mm thermal, 80 mm thermal, A4 invoice HTML
  and WhatsApp plain text.
- Thermal printing/PDF export via expo-print, sharing via expo-sharing, all
  offline. Receipt preview inside the app.
- TIN and VAT number on invoices, per-rate VAT lines, payment breakdown,
  change and balance due, configurable footer.

### Added — settings & data
- Business profile (name, legal name, address, phone, TIN, VAT number, logo),
  currency, default VAT, VAT mode, bill prefix, low-stock threshold, receipt
  width and footer.
- Language switch: English, සිංහල, தமிழ், العربية (Arabic forces RTL).
- JSON backup and restore (confirm-gated), local activity log, and a full
  data-reset that returns the app to onboarding.

### Added — internationalisation
- 386 keys × 4 locales with a CI check (`scripts/check-i18n.mjs`) that fails on
  missing keys, extra keys or placeholder drift.

### Added — engineering
- `src/core` is platform-free and unit tested via `node --test` against compiled
  declarations (25 tests), plus 19 database tests that run the real migrations
  and repositories against in-memory SQLite — 44 tests total.
- Schema v4 with FTS5 search, soft-delete, and append-only sale history.
- Web preview server (`scripts/serve-web.mjs`) with the cross-origin isolation
  headers required by expo-sqlite's WASM worker.
- Docs: `docs/reference-analysis.md` (parity evidence) and `docs/decisions.md`
  (ADR log).

### Security & privacy
- No network calls; no account; no ads; no analytics.
- Permissions minimised: camera, Bluetooth, vibration. Contacts, location,
  overlay and billing permissions from the reference app are not requested.
- Receipt HTML escapes all user-supplied strings.

### Known limitations
- ESC/POS Bluetooth transport is not implemented yet (PDF/WhatsApp share is).
- Supplier purchasing, batch/expiry, stocktake, serials, multi-operator PIN and
  sync are planned for later releases (see `docs/reference-analysis.md` §3.2).
