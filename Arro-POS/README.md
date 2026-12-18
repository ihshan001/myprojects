# Arro POS

**Bill fast. Never lose a sale.**

A point-of-sale app for Sri Lankan shops: open the app, bill a customer in
seconds, take cash or put it on the book, print or WhatsApp the receipt, and see
at a glance who owes you money. Everything works with **no account and no
internet** — the data lives on your phone.

Arro POS is an independent implementation of the **daily billing workflow** of
the reference Khazana POS app (v3.7.0), under its own name, brand, code and
copy. LKR (`Rs`) is the default currency.

It is **not a full clone of Khazana.** Of the reference's 146 screens: 106 built / 18 partial / 22 not built. 106 of them are real screens; the rest are
covered indirectly or absent. What exists is the counter loop (bill → take payment →
print or share → chase dues → close the day) plus the catalogue, stock and
reporting around it. Procurement, stocktake, batches/expiry, estimates/challans, offers, staff,
loyalty, tax returns, accounting and templates **are built**. Still absent:
multi-device sync, online storefronts and marketplace imports, multi-business,
app lock/auth, ESC/POS hardware transports, label printing and per-country
e-invoice APIs (MyInvois / ZATCA / GSTR). See
[`docs/reference-analysis.md`](docs/reference-analysis.md#3-coverage-ledger)
for the screen-by-screen ledger.

---

## What it does

| Area | Highlights |
| --- | --- |
| **Bill** | search or scan, quantity, per-line and whole-bill discounts, extra charges, customer attach, hold/recall |
| **Payment** | cash, card, QR/LankaQR, bank, credit; split payments; tendered amount and change; cash rounding |
| **Receipts** | 58 mm & 80 mm thermal, A4 invoice, WhatsApp text; print, PDF, share — all offline |
| **Products** | categories, units (pcs/kg/g/ml/l…), VAT per product, cost price, photo, barcode, low-stock alert, stock history |
| **Customers** | dues hero with ageing buckets, statement ledger, one-tap WhatsApp reminder, payments on account |
| **Day book** | collections by method, credit given, refunds, expenses, net cash in the drawer |
| **Reports** | daily trend, top products, gross/net profit with margin, VAT by rate, stock valuation |
| **Data** | JSON backup/restore, activity log, import products from CSV, full reset |
| **Languages** | English, සිංහල (Sinhala), தமிழ் (Tamil), العربية (Arabic, RTL) |

Non-goals for v1: accounts, subscriptions, ads, cloud sync, and anything else
that needs the network.

---

## Quick start

```bash
cd Arro-POS
npm install --legacy-peer-deps

npm run web        # browser preview at http://localhost:8081
npm run android    # device/emulator (needs Android SDK)
npm start          # Expo dev server (scan the QR with Expo Go)
```

### Offline web preview of a production build

```bash
npx expo export --platform web
node scripts/serve-web.mjs 8080 dist
```

`scripts/serve-web.mjs` is not optional sugar: expo-sqlite runs SQLite in a Web
Worker backed by WASM + `SharedArrayBuffer`, which browsers only expose to
**cross-origin-isolated** pages. The server sends `Cross-Origin-Opener-Policy`
and `Cross-Origin-Embedder-Policy` on every response, serves `.wasm` with the
right MIME type, and falls back to `index.html` for deep links.

---

## Tests

```bash
npm run check   # everything below, in order
npm run typecheck                 # the whole app, TypeScript strict
npm test                          # compile → typecheck tests → 51 node:test cases
node scripts/check-i18n.mjs       # no missing keys, no placeholder drift (4 locales)
node scripts/check-routes.mjs     # every router.push/Link target resolves to a file
```

Three layers, all in plain Node (no emulator, no native mocks):

| Suite | What it proves |
| --- | --- |
| `tests/core.test.ts` | the money engine: integer parsing, half-up rounding, VAT in basis points (inclusive + exclusive), proportional bill-discount allocation, quantity thousandths, line-discount clamping, cash rounding, remaining-due, receipt rendering (58/80/A4, escaping, credit balance, change) |
| `tests/db.test.ts` | the real migrations run on SQLite: every table/index exists, FTS5 is created, transactions roll back, soft deletes keep bills intact |
| `tests/repositories.test.ts` | the real code paths: cash and credit sales, stock movements, low stock, voiding, returns, dues ageing, customer payments, day summary, top products, stock valuation, held bills, search |

`src/core` is platform-free by design; the DB suite runs the shipped migrations
against an in-memory SQLite through the same `Database` interface expo-sqlite
implements, so schema drift fails the build.

---

## Project layout

```
app/                     expo-router screens (file = route)
  (tabs)/                Home · Bill · Products · Customers · More
  product/[id].tsx       product create/edit
  customer/[id].tsx      customer editor + statement
  sale/[id].tsx          sale detail: reprint / return / void
  receipt/[id].tsx       receipt preview + print / PDF / WhatsApp
  cart.tsx payment.tsx dues.tsx day-book.tsx reports.tsx …
src/
  core/                  pure domain: money, cart maths, receipt rendering, types
  db/                    schema, connection facade, repositories, seed data
  i18n/                  i18next bootstrap + 4 locales
  lib/                   formatting (dates, phones) and printing helpers
  state/                 Zustand store (business, catalog, cart, UI)
  theme/                 design tokens + light/dark palettes
  ui/                    shared components, cart panel, barcode scanner
  hooks/                 derived cart totals
tests/                   node:test suite for src/core
scripts/                 i18n checker, route checker, dead-import cleaner, web server
docs/                    reference analysis + architecture decisions
```

---

## How the money works (the short version)

- **All money is an integer count of cents.** `Rs 1,365.50` is `136550`. No
  floats are stored or computed.
- **Quantities are integers ×1000.** 0.25 kg is `250`, 1.5 l is `1500`.
- **Percentages are basis points.** 18% VAT is `1800`.
- **Rounding is half-away-from-zero, applied once, at the edge.**
- **Bill discounts are spread proportionally** across lines so per-rate VAT stays
  correct; the last line absorbs the rounding drift.
- **Posted sales are immutable.** Corrections are a *void* (stock restored, dues
  reversed) or a *return* (a new negative sale). Product deletion is soft, and
  every sale line keeps a name/price/VAT snapshot.

Both figures and rules are asserted in `tests/core.test.ts`.

---

## Data model

SQLite, schema v4, created and migrated on the device. Key tables:

`business`, `category`, `product`, `customer`, `supplier`, `sale`, `sale_item`,
`payment`, `stock_movement`, `expense`, `contact_payment`, `held_bill`,
`activity_log`, `setting`, `sync_queue` (reserved, unused).

Sale statuses: `paid`, `partial`, `credit`, `void`, `held`, `estimate`,
`returned`. Indexes cover the day book (business + created_at), dues (customer +
status) and product lookup (barcode). FTS5 virtual tables back product and
customer search.

---

## Configuration

`app.json` is branded for Arro POS: name `Arro POS`, slug `arro-pos`, scheme
`arropos`, Android package `com.arro.pos`, icon/splash in the Arro palette, and
only the permissions the app actually uses (camera, Bluetooth, vibration).
Contacts, location, overlay, and billing permissions from the reference app are
explicitly **blocked**.

Releases are built with EAS:

```bash
npx eas build --platform android --profile production
```

Set `expo.extra.eas.projectId` to your own project id first (the value in
`app.json` is a placeholder).

---

## Documentation

- [`docs/reference-analysis.md`](docs/reference-analysis.md) — what was observed
  in the reference app, the 148-route inventory, what was implemented, what was
  deliberately left out and why.
- [`docs/decisions.md`](docs/decisions.md) — architecture decision records
  (money model, discount spreading, receipt pipeline, DB facade, i18n policy,
  web preview requirements, and more).
- [`CHANGELOG.md`](CHANGELOG.md) — everything in 1.0.0, plus known limitations.

## Building the APK

The binary cannot be produced inside the development sandbox — no JDK compiler,
no Android SDK, and neither is reachable (see `docs/decisions.md` ADR-015).
GitHub's runners have both, so the build is a workflow:

1. In the repository, open **Actions → New workflow → set up a workflow yourself**
   and paste the contents of `docs/android-apk.yml` (kept there because this
   account's git token cannot push files under `.github/workflows/`).
2. **Run workflow**, then download the `arro-pos-apk` artifact.
3. `adb install app-release.apk`

The workflow runs the full `npm run check` gate first, so a red build never
produces an APK. It signs with the debug key by default (installs fine, not
Play-ready); add the four `ANDROID_*` repository secrets for a store build.


## Licence

MIT. No code, artwork, wording or data from the reference application is
included.

### Failure reporting

Every screen that writes to the database goes through `src/lib/runAction`, which
guarantees the busy flag clears and the error reaches the cashier as an
`ErrorBanner`. A SQLite constraint used to be able to leave a button spinning
forever with no message, on operations that move money and stock: returns,
voids, goods receipt, stocktake posting, customer payments, PIN setup. All 24
screens that write are converted, and `scripts/check-write-paths.mjs` runs inside
`npm run check` so a new screen cannot reintroduce the bug.

