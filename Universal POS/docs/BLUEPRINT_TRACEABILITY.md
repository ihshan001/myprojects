# Universal POS — blueprint traceability review

Review: 2026-12-01; updated for Phase 7 demo work. This maps the current checkout to every section of [PRODUCT_BLUEPRINT.md](../PRODUCT_BLUEPRINT.md), including its recommendations and later ideas. The blueprint is a product concept: recommendations, sample prices and optional/later items are not all finalized product commitments. This is a code-and-test review, not an independent security audit, certification, or a guarantee that every defect has been found.

**Overall verdict: none of the six phases is complete against the blueprint or production-ready.** Parts of phases 1–4 work as a local demo; phases 5–6 have only groundwork. Guest records, backups and checkpoints are **unencrypted**; use fictional data only. There is no registered business workspace, cloud sync, real payment processing or native-device verification.

Legend: **Demo** = exists only within stated demo scope; **Partial** = meaningful subset or prototype, not the full blueprint item; **Missing** = not implemented; **Unverified** = implemented/scaffolded but not tested in its intended real-world environment. No status implies production readiness.

For a screen-by-screen inventory of placeholders and missing workflows, including the former Expenses placeholder, see [SCREEN_AND_PHASE_GAPS.md](SCREEN_AND_PHASE_GAPS.md).

## Phase 1 — foundation (blueprint §§2–3, 11, 18–20)

| Requirement | Status | Evidence and remaining work |
| --- | --- | --- |
| Guest onboarding, business types, navigation and settings | Partial | `src/Onboarding.tsx`, `src/businessProfiles.ts`, `src/main.tsx`: guided local-demo setup with type, optional fictional owner/contact/logo, sample/empty inventory, draft language, browser receipt width and demo tax/payment preferences; no real business onboarding, date format or units. LKR is fixed. |
| Demo versus real account and guest limits | Partial | The local demo is separate from the web identity prototype; no registered-account workspace exists to separate or migrate. Blueprint guest product/sale limits and plan policies are not implemented or finalized. |
| Google sign-in and offline sessions | Partial / unverified | `src/auth/`: direct GIS web prototype verifies an ID token in the browser and keeps identity in memory only. Real configured provider flow has not been tested; no server session, secure offline session or native login. |
| Local/offline storage and shell | Partial | `src/demoRepository.ts`, `scripts/build-offline.mjs`: IndexedDB transactional snapshot, stale-tab rejection and browser shell cache after an initial online visit. No encrypted database, secure key storage or durable production recovery; ordinary checkout drafts are not automatically persisted. |
| Backup and recovery | Partial | `src/demoBackup.ts`, `src/DemoBackupPanel.tsx`: validated, unencrypted JSON backup (10 MB maximum) and a one-step temporary local checkpoint after reset/restore. Checksum is not authentication; checkpoint expires on the next save and is not an independent backup. |
| Language and accessibility | Partial / unverified | English app; Sinhala/Tamil are draft partial onboarding previews; new setup fields are in English. Full localization, native-speaker review and comprehensive accessibility assessment remain outstanding. |
| Native platform | Unverified / missing | Android Capacitor scaffold and asset sync only; no APK build, emulator, real device, native login or peripheral testing. iOS is not scaffolded. |

## Phase 2 — products and inventory (blueprint §§4–5, 7, 19–20)

| Requirement | Status | Evidence and remaining work |
| --- | --- | --- |
| Product creation/editing, category, brand/description and active status | Partial | `src/domain.ts`, `src/InventoryDetails.tsx`, `src/ProductAttributes.tsx`: local category names and icons can be created/renamed/deleted (products must be moved before deletion); optional description is saved. Brand remains a descriptive attribute rather than a managed entity. Only unused zero-stock products without history/baskets can be deleted; others are retained/inactivated. |
| Variants and configurable attributes | Partial | Independent integer stock, prices, codes, structured options and combination builder (`src/variantBuilder.ts`); up to three axes and 50 generated combinations in one operation. Product-level cost is copied into each sale line; variant-specific costs and variant-specific images are missing. The image picker accepts files but has no explicit camera-capture workflow; any camera option supplied by a device picker is unverified. Suggested fields such as warranty, expiry and weight are descriptive text, not functional rules. |
| Weight, measure, packs and item-specific inventory | Missing | No decimal/weighted checkout or unit conversion, batch/expiry enforcement, individual IMEI/serial tracking, warranty lifecycle, jewellery calculations or certificates. |
| Stock overview, adjustments, history and low stock | Partial | Integer opening/sale/return/adjustment movements and reasoned adjustments; low stock uses a per-product threshold (default five) for each variant. The local multi-item count session records matching lines and linked adjustments; the separate single-item workflow does not save matching counts. Production count lifecycle, permissions and reporting remain missing. Purchase receipts create stock movements; no branch transfers. A manual negative adjustment can be labelled damaged, but there is no dedicated damaged-stock workflow/report. |
| Barcode, QR and labels | Partial / unverified | Internal codes, manual/keyboard lookup, unknown-code product entry, browser Code 128/QR label preview and web camera decoding. Scanning a known code in Sell adds it to the basket; inventory-side entered/keyboard and web-camera lookup opens an exact product/variant. Optional online product lookup is not implemented. Synthetic webcam test exists; real camera/scanner/printed label quality and Bluetooth/native support are not verified. Codes are not GS1-issued. |
| Product spreadsheets | Partial | `src/productCsv.ts`: validated CSV template import/export with limits and preview; not arbitrary Excel import, update/merge, image export or saved variation-axis export. Business import during onboarding is not a setup step; it is available later in Products. |
| Supplier/purchase inventory | Partial | `src/Suppliers.tsx`, `src/suppliers.ts`: demo suppliers, multi-item invoices, stock movements and recorded partial payments. Cancellation reverses stock when available; correction uses a replacement invoice, and recorded payments remain supplier refunds due. No real payments. |

## Phase 3 — POS and sales (blueprint §§6, 8–10, 20)

| Requirement | Status | Evidence and remaining work |
| --- | --- | --- |
| Cart, discounts, tax and payment entries | Partial | `src/Checkout.tsx`, `src/domain.ts`: search, integer quantity/variants, discounts, manual additional tax, cash change, split tender and exact cash. Payment methods are **records only**, not verified or processed. Tax is not compliance support. Custom named payment methods and production review of credit-return policies are missing; credit checkout and repayment records are demo-only. |
| Checkout shortcuts and recovery | Partial | Hold/resume and exact cash exist; held baskets do not reserve stock or preserve checkout customer, tax, discount or payment details. No staff-permission cancellation or add-customer-during-checkout flow; an unknown barcode can open quick product creation without leaving Sell. Unsaved ordinary baskets/checkout inputs disappear on reload. |
| Sales history and returns | Partial | Full and repeated partial demo returns, reasons and selective restocking (`src/returns.ts`, `src/SaleReceipt.tsx`). They do not reverse payments; refund allocation and tax rules need policy/compliance review. |
| Receipts and printing | Partial / unverified | On-screen receipt, browser print dialog, system share/copy where supported. Receipts use the sale UUID as an identifier, not a configurable or sequential receipt-number system. Browser content layouts for 58 mm, 80 mm and A4 are configurable, but actual paper settings are controlled by the print dialog. No generated PDF, configurable business logo/address/phone/footer, direct WhatsApp integration or native/Bluetooth thermal printing. Browser print-to-PDF/physical output is device-dependent. |
| Checkout reliability | Partial / unverified | Atomic IndexedDB save and stale-tab checks; browser tests exercise offline sale and 50 repeated sales. No native crash/power-loss, hardware lifecycle, payment-provider or high-volume production reliability qualification. |

## Phase 4 — business management (blueprint §§7–10, 12–14, 20)

| Requirement | Status | Evidence and remaining work |
| --- | --- | --- |
| Customers and history | Partial | `src/Customers.tsx`: fictional local contacts, archive and linked sale history. On-screen demo statements, balances, due dates and recorded repayments exist; unencrypted statement CSV export exists; no secure account-backed records. |
| Credit, repayments and supplier debt | Partial | Local credit sale, partial repayments, due dates and on-screen statement; supplier invoices, payments and outstanding balances. Returns reduce unpaid credit first, then allocate an explicit cash portion; actual payments and provider reversals are not implemented. |
| Expenses and cash register | Partial | `src/Expenses.tsx`, `src/expenses.ts`: local fictional expense add/edit, notes, one small unencrypted attachment, backup and period total. `src/CashRegister.tsx` provides demo sessions, movements, close and discrepancy; new cash sales, credit repayments, expenses, supplier payments/refunds and explicit cash customer refunds link automatically while open. |
| Dashboard and reports | Partial | `src/SalesReport.tsx` has date-filtered revenue-after-discount-and-tax, refunds and payment breakdown; dashboard shows sales, transaction count, gross units sold, low stock, recent activity and today's top sellers. In-app alerts cover stock, held/unsaved baskets and backup reminders, not background notifications or printer connection detection. No dashboard cash/card received or estimated profit; no daily/weekly/monthly grouped trend, detailed product/best-worst seller, profit or stock reports or general PDF/Excel report exports. Expense details/category totals export as CSV; credit repayments and outstanding balances appear separately. Customer history is basic, not a full customer report. |
| Staff and branch groundwork | Missing | No staff accounts, roles, PIN switching, approvals, attribution, branch stock or consolidated reports. Multiple branches are a later blueprint item, not a first-release promise. |

## Phase 5 — synchronization and recovery (blueprint §§11, 19–20)

| Requirement | Status | Evidence and remaining work |
| --- | --- | --- |
| Durable outbox and automatic sync | Missing | No sync queue, pending/failed indicators, retry process, server acknowledgements, idempotent replay, backend or cloud database. Reconnecting does not upload or sync the demo. `docs/SYNC_RECOVERY_PLAN.md` is a design checklist only. |
| Multi-device conflict and recovery | Missing | Local revision checks protect concurrent tabs on one browser database; they do **not** reconcile multi-device offline sales. No account recovery or cloud backups. |
| Offline subscription validation | Missing | No real account, signed entitlement, periodic revalidation, grace period or secure expiry behavior. |
| Offline operating scope | Partial / unverified | Browser demo products, stock, sales, returns, customers and basic reporting have offline coverage after the shell is cached. Demo expenses and expense CSV export are local; general report exports and offline secure authentication do not exist; printer support is unverified. |

## Phase 6 — monetization and launch (blueprint §§15, 20)

| Requirement | Status | Evidence and remaining work |
| --- | --- | --- |
| Plans, trial and pricing | Partial | `src/PlanPreview.tsx` is read-only and describes non-final ideas. There are no real plan selections, prices, trials or subscriptions. |
| Billing, activation, renewal, expiry | Missing | No payment gateway, subscription ledger, verified provider callback, renewal/cancellation, grace handling or entitlement enforcement. `docs/LAUNCH_SUBSCRIPTIONS.md` is a checklist, not an implementation. |
| Administration and launch | Missing | No admin dashboard, production monitoring/support, approved privacy/terms, audited security, platform store compliance or full launch acceptance. Expiry must never delete historical records, but no expiry feature exists yet. |

## Blueprint scenario coverage (§24)

| Scenario | Evidence / current limit |
| --- | --- |
| 3 colours × 5 sizes; buy two sizes | `src/variantBuilder.test.ts` covers 15 generated variants, stock, a two-size split sale, a return and backup round-trip at the domain level; not a real device/peripheral or end-user usability test. |
| Unknown barcode and split cash/card | Browser test covers manual unknown-code entry; domain tests cover split tender. Synthetic QR camera test is not a physical barcode scanner test. |
| Internet disconnect and 50 sales then reconnect | `tests/browser/mobile.spec.ts` creates 50 local sales offline, reloads and reconnects while preserving local totals and stock. **No cloud synchronization exists**, so this does not test uploading or reconciling those sales. |
| Customer returns an item | Browser and domain tests cover full/partial demo returns; no actual payment reversal or native testing. |
| Grocery 500 g and phone IMEI | Not supported: fractional stock and serialized inventory are missing. |
| App closes during checkout | A Chromium test reloads an unfinished checkout offline and verifies no sale or stock change; the ordinary unsaved basket and checkout fields are lost. Held baskets have their documented limitations. Interrupted-commit tests are simulated and do not replace process-kill or device-power-loss testing. |
| Device restart before pending sync; subscription expiry offline | Not testable end to end: no sync queue or subscriptions/entitlements, and no native-device test. |

## Verification and residual risks

- The previous full run passed 71 unit/domain tests, 11 simulated UI tests and 21 Chromium browser tests. The subsequent section-by-section pass added an inventory-movement example and an abandoned-checkout test; see the latest verification note below. Chromium uses a mobile viewport, not an Android emulator or physical device. Other browser engines were not tested.
- Android asset sync is only a copy/build of web assets, not an APK or native verification. The sandbox lacks JDK, Android SDK and adb. No GitHub Actions workflow is included, and CI has not been verified.
- On 2026-12-01 `npm audit --omit=dev` found zero production dependency advisories; full audit reported four development-tool advisories (three moderate, one high) in the Capacitor CLI tree. Audit results change. The web build warns about Zod annotations and a large bundle.
- Prioritize secure local storage/key management and an authenticated production workspace, then native verification and core workflows. Work on synchronization and billing only with appropriately designed backend, recovery and security controls. Product scope, payment provider, pricing and any guest limits require decisions rather than being inferred from example blueprint values.

## Full blueprint section index

This index makes explicit where every numbered blueprint section was reviewed, including sections that describe design goals or options rather than mandatory features.

| Blueprint section | Assessment and traceability |
| --- | --- |
| **1. Product vision** | Partial: mobile-first, one configurable demo and a local offline shell exist. Android-first production use, fully functional offline operations and a paid business model are not ready. |
| **2. Access and registration** | Phase 1/6 tables above: guest demo only; no registered/free/paid business workspaces, offline secure session, decided guest allowances or entitlements. |
| **3. Onboarding** | Phase 1 above: type, name, optional fictional contact/logo, language, sample/empty start, browser receipt width and demo tax/payment choices. Import is later in Products; real account onboarding, secure storage, date/unit settings and native printer setup remain missing. |
| **4. Adaptive products** | Phase 2 above: common structure, variants and notes exist. Specialised tracking, units, images by variant and true business-specific workflow/report adaptation are incomplete. |
| **5. Barcode/QR** | Phase 2 above: offline code generation, Sell lookup and web scanning are prototypes. Known code scan adds to the basket in Sell or opens a product/variant in inventory; unknown inventory codes can start a product; real peripherals and optional online lookup remain. |
| **6. Checkout** | Phase 3 above: demo basket, discounts, recorded split tenders, hold/resume and returns. Custom method labels, adding a customer within checkout and permission-controlled cancellation are absent. Demo credit sales and debt-first returns are available; allocations require independent review. |
| **7. Inventory** | Phase 2/4 above: movements, purchase receipts and a local multi-item count demo; production count lifecycle/reconciliation, transfers and purpose-built damaged workflow remain. |
| **8. Customers and credit** | Phase 4 above: local fictional directory, purchase history, demo credit due dates, on-screen statements and repayments. Unencrypted statement CSV is available; production financial rules remain. |
| **9. Receipts** | Phase 3 above: on-screen receipt, browser print/share and demo content-width layouts; generated PDF, full customization and verified Bluetooth/thermal/offline printing are absent. Sale UUID is not a dedicated sequential receipt number. |
| **10. Dashboard/reports** | Phase 4 above: local summary and low-stock display; detailed/grouped, product, stock and profit reports and general exports are absent; expense details/CSV and simple credit balances are available. |
| **11. Offline first** | Phase 1/5 above: cached browser demo with no sync queue, secure session, cloud backup or general report export. Local demo expense entry and CSV export exist. Device reliability and printer operation are unverified. |
| **12. Expenses/cash** | Phase 4 above: local expense entry, category CSV and cash-register reconciliation exist. New cash sales, repayments, expenses, supplier payments/refunds and explicit cash customer refunds link while open; one small unencrypted attachment and reasoned expense reversals are supported. Closed sessions are not rewritten. |
| **13. Staff** | Phase 4 above: no roles, staff login/PIN, sale attribution or manager approval. |
| **14. Branches** | Phase 4/5 above: no branch model, transfer, consolidated reports or synchronization. The blueprint marks this as later, not first-release. |
| **15. Subscription** | Phase 6 above: conceptual preview only; no actual plans, trial, billing, verified payment, renewal, reminder, expiry/grace or retention controls. The blueprint's prices are examples, not approved prices. |
| **16. Additional features** | See the separate optional/advanced ideas inventory below. |
| **17. Navigation** | Four primary destinations are present in `src/main.tsx`; supplier/purchase and expense demo screens exist; staff and richer reporting screens do not. One-tap reachability exists for Sell, but usability and one-handed use on physical devices have not been validated. |
| **18. Technology** | React/TypeScript and Capacitor groundwork use the selected stack; IndexedDB is demo storage. No selected/implemented secure production database, cloud/backend, native scanner, generated-PDF engine or native Bluetooth printing. Recommendations in the blueprint are not finalized stack choices. |
| **19. Data structure** | The entity mapping below shows which concepts exist only within a single local snapshot and which are absent. It is not a production schema. |
| **20. Roadmap** | All six phases were **started**, not completed. See the phase tables and `ROADMAP.md`. |
| **21. Simplicity principles** | UI uses shared navigation and simple demo screens. Actual cashier task times, minimal-tap flow, confirmation burden and shopkeeper comprehension have not been usability tested; animation/accessibility require real-device review. |
| **22. Decisions** | React + Capacitor and direct Google sign-in were selected; other recommendations, including yearly billing, final prices, native secure storage and cloud architecture remain decisions. The blueprint's suggested SQLite/PostgreSQL stack is not an implementation mandate or a completed integration. |
| **23. Adaptive experience** | Business type changes suggested descriptive product fields (`src/businessProfiles.ts`), but does not automatically supply business-specific inventory engines, ready-made variant sets, specialist reports, serial/IMEI rules or warranty tracking. |
| **24. Shop scenarios** | Scenario table above records test evidence and missing 500 g, IMEI, real-device restart/sync and subscription-expiry scenarios. Browser/domain tests do not establish shopkeeper acceptance. |
| **Final direction / pre-build design** | The current screens share a visual system, but a complete screen-by-screen specification, production data/security architecture, full offline rules and subscription logic have not been implemented or independently reviewed. The design concept is not evidence of a secure cloud product. |

## Blueprint data entities (§19)

These are *logical mappings*, not claims that separate database tables exist. The demo repository stores one `Store` snapshot in IndexedDB (`src/domain.ts`, `src/demoRepository.ts`). A production data model, migrations and sync-compatible event/record history remain to be designed.

| Blueprint entity | Current app status |
| --- | --- |
| `users`, `businesses` | Missing: no authenticated, registered business/account records. The GIS identity prototype is memory-only and separate from the demo. |
| `business_settings`, `business_categories` | Partial: shop name, type, language, optional fictional contact/logo and demo receipt/tax/payment preferences inside the snapshot; business-type list in source. No production business profile; demo product categories are stored separately. |
| `products`, `product_variants`, `product_attributes`, `product_barcodes` | Demo: product records contain nested variants/attributes/codes; no separate production tables, item serials, batch model or variant images. |
| `categories` | Partial demo: local category names/icons, counts and CRUD; product strings remain compatible and renames update them. Brand is an attribute, not a brand entity. |
| `inventory`, `stock_movements` | Demo: product/variant integer stock and nested movement records. No locations, inventory counting, purchasing, serialized inventory or cross-device ledger. |
| `sales`, `sale_items`, `payments` | Demo: sales embed line-item snapshots and recorded tenders. No real provider transaction or staff/branch association. Returns and held baskets are extra demo records, not full financial workflows. |
| `customers` | Demo: optional local fictional contacts and linked sale snapshots. |
| `customer_payments`, `suppliers`, `purchases`, `purchase_items` | Demo: credit repayments, suppliers, purchase invoices, stock receipts and supplier payment records; no production payment processing or full accounting. |
| `expenses` | Demo: local nested expense records and one small attachment; no production audit policy. |
| `cash_registers` | Demo: new cash sale, repayment, expense, customer refund and supplier payment/refund links while open plus manual movements; no production corrections/audit. |
| `employees` | Missing: no staffing model. |
| `subscriptions`, `sync_queue` | Missing: no subscription ledger or durable sync outbox; plan preview and design documents are not data models or working services. |

## Additional and later ideas (§16 and related text)

- **Present only in demo:** CSV product import/export, product image file picker, full/partial returns, discounts, held baskets, a dashboard low-stock list, local customer directory and browser-native share/copy where supported.
- **Partial or unverified:** low-stock has an in-app list and local alert with per-product threshold, not push notifications; browser product-photo capture is a file-input hint tested only with a synthetic file, not verified native capture; browser share may offer WhatsApp on a device but there is no dedicated WhatsApp integration; browser printing and camera need real-device verification.
- **Missing:** production supplier/credit workflows, profit reports, comprehensive localization, Bluetooth printing and multiple branches.
- **Later/optional:** online store integration and online barcode/product lookup are not present. Multiple branches are also explicitly later in the blueprint. These should not be silently treated as approved first-release requirements.

## Latest verification note

A subsequent pass added two scenario tests: the §7 stock movement example (10 opening, 2 sold, 1 returned, 1 damaged adjustment → 8), and a browser reload during unfinished offline checkout (no sale/stock change, unsaved basket lost). That earlier run passed **72 unit/domain tests, 11 simulated UI tests and 22 Chromium browser tests**. An earlier full browser run had one recovery-test failure because it reloaded before the asynchronous reset completed; the test now waits for the confirmation dialog to close. The two affected reset flows each passed three targeted repetitions, followed by the full passing browser run. A reload is not a real device crash or power-loss test. Real provider, native, physical-peripheral, multi-device-sync and subscription scenarios remain unverified or impossible until implemented.

## Expense-demo verification update

The expense implementation passed 76 unit/domain tests, 13 simulated UI tests and 23 Chromium browser tests. The new offline browser scenario covers add, edit, period summary, backup and restore after reload. Older backups without expenses remain supported; older app versions can reject newer backups containing expense records. This is not native or production financial testing.

## Phase 7 cash-register demo update

The local demo links new cash sales, repayments, expenses, explicit customer refunds and supplier payments/refunds to an open session. Users must avoid duplicating those flows manually. Purchase cancellation reverses stock and tracks refunds due; replacement invoices provide a basic correction. Unpaid-credit returns reduce debt first. Secure storage, independent financial verification, advanced corrections, attachment security and native verification remain outstanding; **Phase 7 is not complete**.

The previous Phase 7 demo checks passed **89 unit/domain tests, 14 simulated UI tests and 26 Chromium browser tests**, including offline invoice/stock/backup and credit/repayment/register/backup scenarios. These tests do not verify production accounting, real payments, native devices or all recovery cases.

The subsequent financial-demo regression passed **95 unit/domain, 14 simulated UI and 27 Chromium browser tests**, plus a production build and `git diff --check`. This includes debt-first returns, supplier cancellation/refunds and register links through offline backup/restore. See [financial verification](FINANCIAL_VERIFICATION.md) for assumptions and remaining independent production gates.

The follow-up Phase 7/8 regression passed **101 unit/domain, 14 simulated UI and 28 Chromium browser tests**, plus the build and `git diff --check`. Tests cover small expense attachments in offline backup/restore, same-session manual register reversals, supplier edits, credit statement CSV, and inventory barcode/count/threshold behavior. These results do not verify production accounting, privacy, physical peripherals, native builds, or the remaining Phase 7 and 8 gaps.

The latest Phase 7/8 demo adds reasoned expense reversal, limited supplier profile history, possible-duplicate warnings, a two-axis matrix and inactive variations. These are local demos, not complete production audit, stock counting, weighted quantities, serial/expiry tracking or peripheral integration.

The latest full regression passed **108 unit/domain tests, 15 simulated UI tests and 30 Chromium browser tests**, plus the build and `git diff --check`. It includes offline expense reversals, supplier history, stock matrix, inactive-variant sale/return checks and CSV/backup round-trips. These do not constitute production financial verification or physical-device tests.

## Multi-item stock-count demo update

More → Stock counts records up to 100 distinct simple products or individual variations per local session, including zero-difference lines. It snapshots expected quantities when added, requires a reason and explicit confirmation, and saves adjustments and history together. Product deletion is blocked for counted products, and backup validation checks count/movement links. Workspace revision conflicts reject stale-tab saves; no stock is reserved and drafts are not persisted. The demo has a 1,000-session limit, unencrypted data and no staff attribution, permissions, audit integrity or production retention policy. It does not complete Phase 8 or verify devices.

The current regression passed **112 unit/domain, 15 simulated UI and 32 Chromium tests**, including offline count persistence and stale-tab rejection, plus the production web build and `git diff --check`. These tests are not independent financial/security review or native-device verification.

## Operations, capture and accessibility groundwork

Expense forms flag non-reversed records with matching description, date, amount and payment method; the user must confirm to save a possible duplicate. This heuristic is not proof and does not prevent all duplicate records. Product management has a browser `capture` input and gallery fallback, which locally resize accepted images; physical camera behavior is unverified. Shared dialogs contain keyboard focus and restore it to the opener where available, but a full accessibility and assistive-technology review remains outstanding. These changes do not complete phases 7–10, establish secure storage or process payments.

## Quick Sale favourites demo

The Sell screen supports local product favourites, ordered by the user and saved in JSON backups. They reuse the normal demo cart, current prices, stock/active checks and variation picker; no stock is reserved by pinning. A distinct amount-only Quick Bill demo is available; restaurant modifiers, multi-business settings, Drive/cloud synchronization and native printer setup remain unimplemented. This demo is unencrypted and does not process payments.

## Quick add and browser printing update

Sell provides a quick-add simple-product workflow and carries an unknown barcode into it without leaving the basket. More → Printing & receipts offers a saved content-width layout and a sample browser test print. Quick add is separate from Quick Bill; native printer integration remains missing. Backup and Google account explicitly state that Drive and device synchronization are not connected. Real account/sync, Drive, native hardware, production financial correctness and physical-device verification remain outstanding.


Guided local-demo setup now supports searchable business types, optional fictional contact/logo, a completion step and shared editable settings for browser receipt layout, demo tax and payment methods. Stock tracking is always on and overselling is not supported; those controls are disabled. Get Started and Explore Demo do not create a registered business. New setup text is English; other languages remain draft partial previews. Data and backups are unencrypted.

Quick Bill now records an explicitly manual, amount-only demo sale without product stock movements; it supports a single recorded payment and optional fictional customer. Discounts, tax calculation, credit, voids and refunds for manual bills are not implemented. Cart/held stock is not reserved and stale revisions cannot overwrite newer stock.
