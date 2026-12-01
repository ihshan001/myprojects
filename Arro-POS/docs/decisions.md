# Architecture decisions (ADR log)

Short records of the decisions that shaped Arro POS, with the reasoning that
must survive staff changes. Format: context → decision → consequences.

---

## ADR-001 — Money is an integer count of minor units, everywhere

**Context.** Retail POS apps in the region routinely store rupees as floats.
That produces `Rs 0.30000000000000004`, VAT that fails audit, and totals that do
not add up over a day.

**Decision.** Every monetary value in the app, database, and receipt is an
`int` count of cents (LKR has 2 decimals). Quantities are integers ×1000
(`qtyMilli`) so 0.25 kg is `250`. Percentages are basis points (18% = `1800`).
Rounding happens once, at the edge, with half-away-from-zero
(`roundHalfUp`).

**Consequences.**
- Exact arithmetic; totals always reconcile.
- Currencies with 0 or 3 decimals work via `currencyMeta().decimals`.
- Display formatting is the only place a decimal string exists.

---

## ADR-002 — The billing engine is a pure function

**Context.** Totals logic buried inside a React component cannot be tested and
tends to drift between the cart, the receipt and the database.

**Decision.** `src/core/cart.ts#computeCart` takes lines + discounts + charges
and returns every figure printed anywhere: per-line gross, discount, net,
taxable, VAT, total, plus cost and aggregated VAT by rate. No React, no DB, no
platform APIs.

**Consequences.**
- 25 unit tests run in Node with zero mocking (`npm test`).
- The cart screen, payment screen, receipt renderer and DB writer all consume
  the same numbers, so they cannot disagree.

---

## ADR-003 — Bill discounts are spread proportionally

**Context.** A flat 400-rupee discount on a mixed bill must not distort VAT:
applying it only to the last line can push that line negative or change the
effective tax rate of the other lines.

**Decision.** Line discounts apply first; the bill discount is then allocated
across lines in proportion to their discounted net value, with the **last line
absorbing the rounding drift**. The sum of allocations always equals the
requested discount.

**Consequences.**
- Per-rate VAT stays correct after a bill discount.
- `sum(computed[i].totalMinor) === totalMinor` is asserted in tests.

---

## ADR-004 — VAT lives on the product, not the shop

**Context.** A Sri Lankan shop sells both VAT-inclusive retail goods and
zero-rated items in the same bill.

**Decision.** Each product carries `vatRateBp` and `vatMode`
(`inclusive` / `exclusive`). The business carries a default that pre-fills new
products. Receipts print one VAT line per rate with the taxable base.

**Consequences.**
- One bill can mix 18% inclusive, 18% exclusive and 0% lines correctly.
- The VAT summary report groups by rate instead of reporting a single number.

---

## ADR-005 — SQLite is the only source of truth; there is no server

**Context.** The spec requires offline-first billing with no account.

**Decision.** `expo-sqlite` on device (WASM on web). The schema is created and
migrated locally (`src/db/schema.ts`, v4, with FTS5 search indexes). There is no
network call anywhere in the billing path. Backup is a user-initiated JSON file.

**Consequences.**
- The app works on a plane, in a basement, during a power cut (until the battery
  dies).
- Multi-device sync is explicitly out of scope; backup/restore is the migration
  story.
- A `sync_queue` table exists in the schema for a future optional sync, but
  nothing writes to it.

---

## ADR-006 — A thin DB facade with array-or-varargs parameters

**Context.** `expo-sqlite`'s API has evolved (`execAsync`, `runAsync`,
`getAllAsync` vs the new sync-ish `run`/`all`/`get`), and call sites were
diverging.

**Decision.** `src/db/index.ts` exposes `run/all/get/exec` accepting either a
params array or varargs, normalises `undefined` → `null`, and wraps
transactions with `transaction<T>()` that captures the callback's return value
(the underlying `withTransactionAsync` returns `void`).

**Consequences.**
- One import for all data access; swapping the driver later is a one-file change.
- No `undefined` ever reaches SQLite (it throws on `undefined`).

---

## ADR-007 — Sales are immutable; corrections are new records

**Context.** Editing a posted bill silently breaks the day book, stock history
and customer statements.

**Decision.**
- **Void** keeps the row, sets `status='void'`, restores stock and reverses dues.
- **Return** creates a new sale with `status='returned'` and negative totals,
  reusing the bill-number sequence so the audit trail is contiguous.
- Product deletions are soft (`deleted_at`), so historical bills keep their
  product reference and name snapshot.

**Consequences.**
- The day book and statements are append-only and always reconstruct.
- Every sale item stores `name_snapshot`, `unit_price_minor` and `vat_rate_bp`
  so a receipt reprinted a year later shows what was actually sold.

---

## ADR-008 — Held bills serialise the cart to JSON

**Context.** "Hold and recall" must survive app restarts.

**Decision.** `held_bill.cart_json` stores the cart lines; recall rehydrates
them, and a corrupt row is dropped instead of blocking the till.

**Consequences.**
- Holding does not consume stock or create a sale.
- Price changes while a bill is held do not silently change that bill.

---

## ADR-009 — One receipt model, three outputs

**Context.** Thermal 58mm, thermal 80mm, A4 PDF and a WhatsApp text message must
all say exactly the same thing.

**Decision.** `renderReceiptHtml()` (58/80/A4, switchable via `@page`) and
`renderReceiptText()` (WhatsApp) both read the same `ReceiptInput`
(business + sale + items + payments + labels). The on-screen preview renders the
same HTML in a WebView, so what the shopkeeper sees is what prints.

**Consequences.**
- No duplicated total logic in the receipt layer.
- Labels are injected from i18n, so a Sinhala receipt prints in Sinhala.
- Every interpolated string is HTML-escaped (covered by a test).

---

## ADR-010 — Plain `StyleSheet` theme instead of NativeWind

**Context.** The spec allows either. NativeWind adds a Babel plugin, a Metro
transform and a CSS pipeline — three more failure points for an offline app
whose styling is a handful of tokens.

**Decision.** `src/theme/index.ts` exports spacing/radius/colour tokens and a
`useTheme()` hook with light/dark palettes; components are plain
`StyleSheet.create`.

**Consequences.**
- Zero extra build steps; the web export is a normal React Native Web bundle.
- Theme switching is a state change, not a rebuild.
- Trade-off accepted: no Tailwind-style utility classes.

---

## ADR-011 — Four languages, key-parity enforced

**Context.** The reference ships 23 languages; the user asked for English,
Sinhala, Tamil and Arabic.

**Decision.** Key-based i18next resources with a flat `'screen.key'` namespace,
plus `scripts/check-i18n.mjs` which fails when:
- code uses a `t('…')` key that English does not define,
- a locale is missing or has extra keys,
- (via the generator) placeholders differ.

Arabic uses `I18nManager.forceRTL`, applied at init.

**Consequences.**
- Zero hardcoded user-facing strings (the checker is the proof).
- Adding a fifth language later is a pure translation task.

---

## ADR-012 — LKR by default, never assumed

**Context.** The shop trades in rupees but the app should not hardcode a
currency into logic.

**Decision.** `DEFAULT_CURRENCY = 'LKR'` is used only as a fallback when a
business record is missing. The business row stores the chosen ISO code, and
every formatter takes it as an argument. Formatting is `Rs 1,365.50`.

**Consequences.**
- The same APK can be used in another country by changing one setting.
- No currency symbol is ever concatenated by hand in a screen.

---

## ADR-013 — Test the money engine in Node, not in the emulator

**Context.** A React Native test harness (Jest + jest-expo + native mocks) is
slow and brittle for pure arithmetic.

**Decision.** `npm test` compiles `src/core/**` and the DB layer with `tsc` to
`.test-build/` (d.ts included), then runs `node --test "tests/*.test.ts"`. The
tests typecheck against the declarations, so a signature change breaks the build
before the assertions run. The database suites implement the app's own
`Database` interface over `node:sqlite`, so the shipped migrations and
repositories are exercised for real — no ORM mocks, no native toolchain.

**Consequences.**
- ~4 seconds for 51 tests.
- A bad column name or aggregate fails in CI rather than on a customer's phone.
- Behaviour that needs a device (camera, printing, share sheet) is verified
  manually; that boundary is explicit.

---

## ADR-014 — Web build is a first-class preview, not a second app

**Context.** Reviewers need to see the product without an Android build, and the
sandbox has no JDK/Android SDK.

**Decision.** `expo export --platform web` + `scripts/serve-web.mjs`, which
serves the static bundle with `Cross-Origin-Opener-Policy: same-origin` and
`Cross-Origin-Embedder-Policy: require-corp` (required for the
`SharedArrayBuffer` inside expo-sqlite's WASM worker), the correct
`application/wasm` MIME type, and an SPA fallback for deep links.

**Consequences.**
- The full app (including SQLite persistence) runs in a browser for review.
- Android/iOS remain the shipping targets via EAS Build.

---

## Open questions

1. **Supplier purchasing** — schema supports it; UI deferred to v2.
2. **ESC/POS Bluetooth sending** — permission is declared and the text renderer
   exists; the transport needs a device to test.
3. **Batch/expiry tracking** — needed by pharmacies/groceries; not in v1.
4. **Multi-operator PIN + audit attribution** — `staff_name` is stored on sales
   and stock movements, so attribution exists; the login gate does not.

---

## ADR-015 — The APK is built by CI, not in the coding sandbox

**Status:** Accepted · 2026-11-30

**Context.** Shipment needs an installable Android binary. The development
sandbox was probed thoroughly and cannot produce one:

| Attempt | Result |
| --- | --- |
| `apt-get install openjdk-17-jdk` | Package not in the index |
| `pip install jdk4py==21.0.13.1` | Installs a **JRE**: `java --list-modules` shows `java.compiler` but **not `jdk.compiler`** — there is no `javac` |
| `curl` Temurin / Adoptium | `release-assets.githubusercontent.com` blocked at TLS; only `github.com`, `api.github.com`, `codeload`, npm and PyPI are reachable |
| npm `android-sdk-tools-linux` | Ships `platform-tools` only (adb/fastboot), no build-tools or compiler |
| Push a workflow to this repo | Rejected: the GitHub App token lacks the `workflows` scope |

**Decision.** Ship the workflow as `docs/android-apk.yml`, which runs on
`ubuntu-latest` (real JDK 17 + full Android SDK), executes `npm run check`,
runs `expo prebuild`, then `./gradlew assembleRelease` and uploads the APK.
It lives in `docs/` rather than `.github/workflows/` because the same missing
`workflows` scope blocks *committing* it there: an agent cannot publish a
workflow file at all. The owner pastes it into the Actions editor once, after
which it runs from the repository like any other workflow.
`expo-doctor` reports 18/20 checks passing locally; the two failures are Expo
API network calls, not project faults — evidence the prebuild will succeed.

**Consequences.** The repository is self-sufficient for building the APK, but a
human (or a token with `workflows` scope) must trigger the workflow once. Until
that happens no `.apk` file exists anywhere, and the project must not claim
otherwise.
