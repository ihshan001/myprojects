# Universal POS — implementation progress

This tracks the current **demo implementation**, not a promise of production readiness. The full product requirements and proposed phases are in [PRODUCT_BLUEPRINT.md](PRODUCT_BLUEPRINT.md). The chosen implementation is React/TypeScript with Capacitor groundwork. See the [blueprint traceability review](docs/BLUEPRINT_TRACEABILITY.md) and [earlier phase review](docs/PHASE_AUDIT.md) for gaps and verification limits. The [screen-by-screen gap register](docs/SCREEN_AND_PHASE_GAPS.md) explicitly lists non-interactive placeholders, missing screens and phase-level follow-up. The proposed [upgrade phase plan](docs/UPGRADE_PHASE_PLAN.md) maps the variant matrix, express checkout, restaurant, printers, recovery and workspace upgrades to these existing phases; it does not replace or mark them complete.

## Phase 1 — Foundation: in progress

- [x] Shared mobile-first visual design and responsive navigation.
- [x] First-use guest setup: searchable business type, optional fictional profile/logo, sample or empty demo inventory, supported demo preferences and next steps.
- [x] Browser-local demo workspace and production web shell cache after an initial online load.
- [x] Configurable web-only Google Identity Services prototype, isolated from demo data.
- [ ] Configure and verify the provider end to end; registered business workspace and secure native/offline session handling.
- [x] Transactional IndexedDB demo storage, legacy demo migration, structural corruption checks and stale-write detection.
- [x] Manual demo backup and confirmed restore with schema and checksum validation (unencrypted).
- [x] Browser storage persistence status, optional persistence request and quota estimate; not a substitute for backups.
- [ ] Encrypted production local database and production backup/recovery.
- [ ] Full business onboarding and settings (secure real-business data, date, native receipt and measurement preferences); finalize guest limits and account separation. Fictional local profile and browser receipt layout are available.
- [x] Capacitor Android project scaffolding.
- [ ] Android debug build, emulator/device testing and native Google sign-in; iOS packaging and testing. Mobile-browser smoke tests run in Chromium; no CI Android build is configured.
- [x] Draft Sinhala/Tamil onboarding preview and saved language preference.
- [ ] Full-app Sinhala and Tamil localization and native-speaker review.

## Phase 2 — Products and inventory: in progress

- [x] Simple and variant products with independent variant price and stock.
- [x] Optional business-suggested and custom descriptive details.
- [x] Stock adjustments with reasons and movement history.
- [x] Optional SKU/barcode for simple products and variations; manual or keyboard-style barcode lookup with duplicate and stock checks (physical scanner not tested).
- [x] Demo combination builder generates up to 50 variations with structured type/value pairs, zero opening stock and editable prices and codes. A two-axis matrix adjusts existing combinations with a reason; inactive variations retain stock/history but cannot be sold.
- [x] Optional locally stored product images and active/inactive product status.
- [x] Delete unused zero-stock products; products with sales, movements or basket references must be retained and can be made inactive.
- [x] Edit an individual variation’s optional type/value pairs; changes are saved in backups and product CSV.
- [x] Reusable product-specific variation types and generation of missing combinations; changing types does not mutate existing variants.
- [ ] Serialized items, expiry/batch rules, weighted quantities, unit conversions and variant images.
- [x] Demo per-product low-stock threshold (applied to variations) and single-item whole-unit count adjustments; matching counts are not saved in this workflow. Thresholds are included in JSON backup, not product CSV.
- [x] Demo multi-item whole-unit count sessions with history, linked adjustments and JSON backup.
- [ ] Production physical count lifecycle/reconciliation, notifications, dedicated damaged-stock handling and branch transfers.
- [x] Demo product CSV import/export with preview, validation, opening stock movements and duplicate-name protection.
- [x] Demo internal-code generation and Code 128 / QR browser label preview and print dialog.
- [x] Web camera demo with local barcode/QR decoding and manual fallback; synthetic camera test passed.
- [x] Inventory-side lookup by entered/keyboard barcode and browser-camera scan opens the matching product and selects its variation for stock.
- [x] Browser photo-capture input for product images, with local resizing and file-picker fallback; synthetic-file test only.
- [ ] Physical photo capture, scanner, camera, printer and native device verification; native camera and printing integration.
- [ ] Decide whether optional online product lookup and later online-store integration are in scope.
- [ ] Broader spreadsheet formats and update/merge workflows.

## Phase 3 — POS and sales: in progress

- [x] Demo cart, sales, item and bill discounts, split tender, cash change and on-screen receipt.
- [x] Demo Quick add from Sell saves a simple product with opening stock before adding it to the current basket; unknown codes can be carried into the same flow. This is not amount-only Quick Bill.
- [x] Demo Quick Sale favourites: pin, remove and reorder products locally; product tiles use the same variation selection, current price and stock checks as normal checkout. JSON backup preserves the order.
- [x] Demo hold/resume with local persistence, stock checks and transactional sale completion.
- [x] Simple per-sale additional tax percentage after discounts; not tax-compliance support.
- [x] Full and repeated partial demo returns, with per-line optional restocking and proportional refund allocation; no actual payment is reversed.
- [x] Browser receipt print dialog and system-share/clipboard text where available; local 58 mm/80 mm/A4 content layout and sample test-print screen. Actual printer and paper selection remain in the browser/system dialog.
- [x] Demo customer credit checkout, balances and partial repayments. Unpaid-credit returns reduce the outstanding balance first; explicit cash portions link to an open register.
- [ ] Comprehensive tax configuration, generated PDF, receipt customization and native/Bluetooth receipt printing and hardware printer settings; full credit-return policy.
- [ ] Staff-approved cancellation, adding a customer during checkout, custom payment method labels and a safe ordinary checkout-draft recovery strategy.
- [ ] Real payment integrations and device-level checkout reliability testing.

## Phase 4 — Business management: in progress

- [x] Basic local date-filtered sales and payment summary.
- [x] Demo customer directory: local add, edit, search, archive and backup/restore.
- [x] Optionally link an active demo customer at checkout; show purchase history and partial/full refunds, preserving the customer name on the sale.
- [x] Local demo expenses: add/edit, date, category, recorded payment method, optional note, backup/restore and separate date-filtered expense total. Fictional data only.
- [x] Demo expense details and category totals with CSV export for the chosen date range.
- [x] One optional JPEG/PNG/PDF expense attachment up to 250 KB; unencrypted workspace, download and JSON backup.
- [ ] Expense production audit/corrections policy and secure storage. A reasoned demo reversal preserves the original; an open original cash session receives a linked correction, while closed sessions remain unchanged. No money moves.
- [x] Manual demo cash-register sessions: opening, manually entered movements, counted close, discrepancy and backup/restore. New cash sales, repayments, expenses, supplier payments/refunds and explicit cash customer refunds are linked when a register is open.
- [ ] Cash register safe correction/audit policies, staff permissions and production verification; linked flows exist only for new cash activity while open.
- [x] Demo customer credit sales, outstanding balances, partial repayments, due dates and an on-screen statement.
- [ ] Production credit, mixed-payment/credit return and payment-reversal policy. Demo statement CSV export is available and unencrypted.
- [x] Demo suppliers, multi-item purchase invoices, costs, partial payments and purchase stock receipts.
- [ ] Richer purchase corrections, staff-attributed tamper-resistant audit, detailed reporting and accounting integration. Supplier edits keep previous demo snapshots and invoices preserve recorded names. Demo cancellations and replacement invoices are available; payments are not processed.
- [ ] Sales by day/week/month, product, payment, inventory, expense, customer, credit and estimated gross-profit reports; PDF/Excel export and sharing. Home needs payment and estimated profit summaries.
- [ ] Staff roles, permissions, PIN switching, sale attribution, register sessions and manager approvals.
- [ ] Later: branch-specific inventory, transfers and consolidated reports.

## Phase 5 — Sync and recovery: started

- [x] Local one-step recovery checkpoint for a reset or backup restore, stored atomically and invalidated by later saves; not a separate backup.
- [x] Initial [sync and recovery design](docs/SYNC_RECOVERY_PLAN.md) documenting constraints and unimplemented requirements.
- [ ] Durable transaction queue, idempotent sync, cross-device conflict handling, cloud backup and account recovery.
- [ ] Subscription validation, multi-device groundwork and offline failure testing.

## Phase 6 — Monetization and launch: started

- [x] Offline, informational preview of proposed plan concepts; no plan selection, pricing, billing or entitlements.
- [x] Initial [launch and subscription design checklist](docs/LAUNCH_SUBSCRIPTIONS.md), with decisions still open.
- [ ] Final plan/pricing decisions, authenticated billing, payment verification, subscriptions and renewal.
- [ ] Offline entitlement validation, user-safe expiry and feature restrictions, administration and production testing.

**Important:** Demo data is stored in browser IndexedDB without encryption or a secure production database. It can be lost if browser storage is cleared and should not contain real shop information. Payment entries are not processed or verified.

## Additional phases — gaps found during the full screen review

These phases organize work omitted or under-specified in the original phase list. They **do not** mean phases 1–6 are complete, change the blueprint's later/optional priorities, or require a particular backend. Some tasks overlap earlier phases and must be coordinated with them.

### Phase 7 — dependable daily operations: started

- [x] Local cash-register demo with opening, close and discrepancy. New cash sales, credit repayments, expenses, explicit customer cash refunds and supplier payments/refunds link automatically while open; manual movements are also possible.
- [ ] Complete linked and closed-register correction history and permissions. Same-session manual and expense reversals are available; a same-type-and-amount warning and confirmation can flag but cannot reliably prevent duplicates. New cash refunds, expenses and supplier payments link transactionally while open; existing entries are not reconciled automatically.
- [x] Demo suppliers and multi-item purchases, stock receipts, invoices, balances and recorded partial payments.
- [ ] Tamper-resistant staff-attributed supplier audit, advanced purchase correction workflows and accounting integration. Demo profile edits preserve earlier snapshots and invoice names. Cancellation with stock reversal and replacement invoices is available as a demo; payments are not processed.
- [x] Demo customer credit sales, repayments, due dates and on-screen statements; offline and backup scenarios covered.
- [ ] Independent review of demo credit-return policy, production financial verification and recovery. Unencrypted demo statement CSV export is available.
- [x] Date-filtered demo expense details, category totals and CSV export.
- [ ] Complete expense operational controls and outstanding Phase 4 work. One small unencrypted fictional attachment is supported per expense; a matching-description/date/amount/method warning requires confirmation but cannot prove duplication.
- Exit: realistic offline day, register, supplier and credit scenarios pass with backup/restore and cross-feature consistency tests.

### Phase 8 — specialist inventory and devices: started

- [ ] Weighted units and conversions, batches/expiry, individual IMEI/serial and warranty handling; business-specific configuration and reports.
- [x] Demo barcode scan/lookup to open inventory, product-level low-stock thresholds, whole-unit count adjustments, two-axis stock matrix, inactive variation status, and local multi-item count sessions with history, linked adjustments and stale-write protection.
- [ ] Production-grade count lifecycle, audit, permissions and reporting, native photo capture and physical device verification. A browser capture input is available but has not been tested on a physical device. The local session demo does not reserve stock or persist drafts.
- [ ] Native camera, keyboard/Bluetooth scanners and local receipt/label printing; validate on actual Android devices and representative peripherals.
- Exit: blueprint clothing, 500 g grocery, IMEI and offline print scenarios pass on supported hardware.

### Phase 9 — secure product, accessibility and insights: groundwork only

- [ ] Select and implement encrypted local production storage, key management, secure registered workspace and recoverable offline authentication.
- [ ] Complete full-app Sinhala/Tamil localization, accessibility, usability and performance work with native speakers and shopkeepers. Shared dialogs now have keyboard focus containment and restoration; this is not a full accessibility review.
- [ ] Correct detailed reports (including profit policies), export/sharing, configured receipts and simple staff permissions/approvals.
- Exit: independently reviewed security and financial behavior, accessibility/usability results and tested recovery, not just a browser demo.

### Phase 10 — connected services and release hardening: not started

- [ ] Choose a backend and build authenticated, idempotent sync/outbox, cloud backup, conflict handling and account recovery; start with one device per shop.
- [ ] Decide plan rules and build verified subscriptions, offline entitlements, expiry recovery and operations tools; examples in the blueprint are not final pricing.
- [ ] Production rollout, support, observability, privacy, real-provider/peripheral testing and release procedures.
- [ ] Later, subject to scope decision: multi-device/multi-branch and online-store integration.
- Exit: real-provider, native-device, offline/reconnect, restoration and renewal/expiry scenarios pass end to end; never lock users out of their historical data.

## Upgrade workstreams — proposed, not started

See [UPGRADE_PHASE_PLAN.md](docs/UPGRADE_PHASE_PLAN.md) for dependencies, concrete tasks and exit tests. These cross-cut existing phases and do not assert that any earlier phase is complete.

- [ ] **U1:** reliable local sale/receipt and financial foundations (phases 1, 3, 4, 7).
- [ ] **U2:** harden the demo stock matrix and inactive combinations for production, accessibility and all edge cases (phases 2, 8).
- [ ] **U3:** Normal POS, Quick Bill and Quick Sale on one transaction engine (phase 3). Product favourites are available as a demo; amount-only demo billing is available; production hardening and manual-bill returns, credit, discounts and tax remain.
- [ ] **U4:** restaurant modifiers, add-ons and price configuration (phases 2, 3, 8).
- [ ] **U5:** durable receipt/reprint and native printers (phases 3, 8).
- [ ] **U6:** secure recovery, Google Drive backup and single-device cloud sync, subject to security/provider decisions (phases 1, 5, 9, 10).
- [ ] **U7:** multi-business workspaces and later multi-device synchronization (phases 5, 9, 10).
- [ ] **U8:** optional kitchen tickets and recipe/BOM inventory (phases 3, 8, 10).

Current demo records and backups remain unencrypted; payments are recorded, not processed. Proposed future backup encryption and cloud capabilities are not implemented.
