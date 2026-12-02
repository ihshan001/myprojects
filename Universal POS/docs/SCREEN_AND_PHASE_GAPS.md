# Screen-by-screen blueprint gap register

Reviewed 2026-12-01 and updated for Phase 7 demo work against `PRODUCT_BLUEPRINT.md` and the application source. This register tracks what the user can actually reach, not whether a phase was started. **None of the six phases is complete.** A checked item in `ROADMAP.md` means the narrowly described *demo* works; it does not mean the blueprint feature, screen, native implementation or production phase is complete. The checklist below describes remaining work, not a claim it has been implemented.

Statuses: **Missing** = no usable feature; **Partial demo** = only the described subset; **Unverified** = real device/provider/use has not been checked. Source inspection is not exhaustive security, accessibility or usability testing. Use fictional data only: demo data and backups are unencrypted.

## What is actually in More?

| Visible item | Current behavior and gap | Phase / blueprint |
| --- | --- | --- |
| Expenses | **Partial demo.** Now opens a local add/edit expense screen with optional notes and a date-filtered total in Sales summary. It was previously a non-interactive placeholder. Date-filtered details/category totals and CSV export exist; one small JPEG/PNG/PDF attachment is supported per expense, including unencrypted backup; secure production data and full correction history remain missing. | 4; §§10–12, 16–17 |
| Labels & camera — **WEB DEMO** | **Partial demo.** The More row is also a non-interactive `<div>`; camera scanning is reached from Sell and labels from product management, not from that row. Native camera integration and real scanner/print testing are missing. | 2; §§5, 9, 11, 16 |
| Shop settings | **Partial demo.** Shop name, business type, language, optional fictional owner/contact/logo, browser receipt content width, demo tax toggle and selectable payment methods are available. Currency is fixed to LKR. Stock tracking cannot be disabled and overselling is blocked; date, units, production tax and printer configuration remain absent. Sinhala/Tamil are draft onboarding previews, not whole-app translations. | 1; §§3, 9, 16 |
| Sales history | **Partial demo.** Locally recorded sales and demo refund flows work, but no permissions, payment reversal, production audit or verified native behavior. | 3–4; §§6, 9–10, 13 |
| Google account | **Partial demo / unverified.** Separate, configurable web identity prototype; no registered workspace, native sign-in or secure persistent offline session. | 1; §§2–3, 11 |
| Demo backup and Reset demo data | **Partial demo.** Local JSON backup and temporary replacement checkpoint, both unencrypted; neither provides secure account recovery or cloud backup. | 1, 5; §§11, 18 |
| Cash register | **Partial demo.** Open, manually record movements, close with a counted amount and review discrepancies/history. New cash sales and cash credit repayments are linked while open; new explicit cash refunds, Expenses, supplier payments and supplier refunds also link while open; earlier and manual entries are not reconciled. No staff attribution or production audit/correction workflow. | 4, 7; §12 |
| Sales summary | **Partial demo.** Date-filtered revenue, discounts, refunds and original payment breakdown, not a full report center. Expense details and CSV exist, but not profit or general report export. | 4; §10 |
| Customers | **Partial demo.** Fictional local directory and linked purchase history; demo credit sales, repayments, due dates and on-screen statements exist. Unpaid-credit returns reduce debt first; production financial policies remain unverified. | 4; §8 |
| Suppliers & purchases | **Partial demo.** Fictional supplier invoices add stock; partial payment records and balances are local. Demo cancellation reverses stock and tracks refunds due; replacement invoices provide basic corrections. Supplier profiles can be edited while invoice snapshots stay unchanged; local edits keep previous profile snapshots, but staff-attributed tamper-proof audit and richer accounting are missing; payments are not processed. | 4, 7; §7 |
| Plan ideas | **Preview only.** Not a plan selector, purchase, trial, subscription or billing workflow. | 6; §15 |

## Missing screens and workflows, including ones with no placeholder

The placement below follows the blueprint's phase grouping as closely as practical. Some work crosses phases; ordering does not mean later/optional ideas are approved launch scope. See the blueprint for full requirements and `BLUEPRINT_TRACEABILITY.md` for implementation evidence.

### Phase 1 — access, onboarding and settings

- [ ] Registered-business onboarding and workspace: direct Google sign-in with an authenticated real account, secure offline session and isolation from guest demo. Provider/native flows remain unverified.
- [ ] Complete business settings: optional fictional contact and logo, fixed LKR, demo tax toggle and browser receipt layout are implemented; secure real-business storage, other currencies, date format, units, tax compliance and native printer settings remain missing.
- [ ] Inventory setup choices including spreadsheet import during onboarding (CSV exists later in Products).
- [ ] Full English/Sinhala/Tamil UI and native-speaker review; accessible navigation and actual device usability checks.
- [ ] Production encrypted local data/key handling, tested recovery and Android build/device testing. The browser's cached shell only reopens offline after an initial online visit.

### Phase 2 — products, scans and inventory

- [ ] Category names/icons, counts and local CRUD are available; moving products is required before deletion. A managed brand catalogue and production audit/permissions remain absent.
- [ ] Inventory scan flow opens an existing product and offers registration for unknown codes. Verify physical keyboard scanners, camera/torch and printed codes.
- [ ] Real native camera/scanner integration, variant-specific images and physical-device photo testing. The browser product-photo capture input has only been tested with a synthetic file; support depends on the browser/device.
- [ ] Weighted/decimal sales and stock, units/packs/conversions, batch and expiry, per-item IMEI/serial and warranty workflows; business-specific fields alone do not enforce these rules.
- [ ] Production stock-count lifecycle, permissions, durable drafts, reporting and reconciliation, notifications and dedicated damaged-stock handling. In-app stock and backup reminders are available while open, but background notifications are missing. The local multi-item count demo saves matching and changed lines with linked adjustments; the separate single-item adjustment does not save matching counts.
- [ ] Product import/export beyond the current CSV demo: supported formats, update/merge, relevant images and saved variation-axis configuration as scoped. Test hardware and native behavior.

### Phase 3 — checkout, sales and receipts

- [ ] Permission-controlled cancellation, add-customer-during-checkout and a safe unsaved-checkout recovery strategy. Hold/resume does not save customer, discounts, tax or payment details and does not reserve stock. Simple-product quick-add and a separate amount-only Quick Bill are available in Sell. Manual bill discounts, tax calculation, credit, voids and refunds and advanced quick add remain missing.
- [ ] Complete credit-return rules, custom payment methods, and consistent tax and financial rules. Demo credit checkout and repayment records exist. Existing cash/card/QR amounts are records only, not verified payments.
- [ ] Receipt configuration (business details/logo/footer), receipt numbering policy, actual locally generated PDF, 58/80 mm layouts and tested offline native/Bluetooth thermal printing. Browser print/share is device-dependent and does not establish these.
- [ ] Verified refund/payment-reversal policy, discount/return permissions and real-device crash, lifecycle and hardware reliability tests. Demo returns only record amounts and stock movements.

### Phase 4 — More: business management and reporting

- [x] **Expense demo:** add/edit and view fictional expenses with description, category, amount, date, recorded payment method and optional note; local backup/restore and a period total.
- [ ] **Expense completion:** production security and full correction/audit policies; a single small unencrypted attachment, reasoned expense reversals and open-register cash linking are available. Date-filtered details and CSV are available.
- [x] **Cash register demo:** opening cash, manual cash sale/refund/expense/addition/withdrawal records, expected/counted close, discrepancy and backup.
- [ ] **Cash register completion:** prevent duplicate manual entries; define safe corrections, permissions and audit. New cash transactions from sales, repayments, expenses, customer refunds and supplier payments/refunds link automatically while open; no actual payments are processed.
- [x] **Customer credit demo:** balances, checkout, partial repayments, due dates and an on-screen statement; the Rs. 12,000 / 5,000 / 2,000 example is covered by a domain test.
- [ ] **Customer credit completion:** independent review of the demo debt-first return policy; statement CSV export is available and unencrypted; no actual payment processing.
- [x] **Suppliers and purchases demo:** supplier records; multi-item invoices, costs, partial recorded payments, balances and stock-receipt movements.
- [ ] **Suppliers and purchases completion:** staff-attributed tamper-resistant audit, richer corrections, accounting integration and production verification. Demo supplier profile editing exists. Demo cancellation reverses stock and tracks supplier refunds; correction uses a replacement invoice.
- [ ] **Reports and dashboard:** daily/weekly/monthly groupings; best/worst sellers, inventory, expenses, customer/credit, payment and estimated gross-profit views; local date filters and appropriate PDF/Excel export and report sharing. Today's payment totals and estimated gross profit are not on Home. Gross profit must correctly account for cost, discounts and returns; sale lines currently use product-level cost, not variant-specific cost.
- [ ] **Staff:** employee records, simple owner/manager/cashier/stock roles, PIN switching, sale attribution, register sessions, employee sales and approvals for sensitive discounts/refunds/deletion. No staff screen exists.
- [ ] **Later, not first-release:** branches, branch stock transfers, separate registers/staff/expenses and consolidated reporting. Branch sync requires an architecture and scope decision.

### Phase 5 — synchronization and recovery

- [ ] Durable local outbox and pending/synced/failed status, automatic retries and idempotent server processing; no sync queue or server is currently implemented.
- [ ] Cloud backup, authenticated account recovery, conflict handling and device restart/retry tests. Reconcile sales and stock movements rather than blindly overwriting balances. One device first is the blueprint recommendation; multi-device is more complex.
- [ ] Secure offline entitlement cache and validation, coordinated with Phase 6. Local recovery checkpoint is not an independent backup or cloud sync.

### Phase 6 — plans and launch

- [ ] Decide actual plan limits/prices/trial, suitable payment provider and grace-period policy. Blueprint prices are examples, not approved pricing; neither a provider nor a backend has been selected.
- [ ] Build subscription activation, verified payments, renewal, reminders, offline entitlement checks and administration. Preserve access to existing records/export when a subscription expires.
- [ ] Production security/privacy, financial and accessibility review; real-device, peripheral and shopkeeper scenario testing. No APK, real payment or real Google provider flow has been verified.

## Where to start

1. Complete financial correction policies, independent accounting verification and safe register adjustments; keep fictional-data warnings until secure storage exists.
2. Add the other absent Phase 4 screens and reports incrementally; do not present a summary as a full report or claim payment verification.
3. In parallel, decide the secure production storage/account architecture and native verification approach before using real business information. Cloud/sync and billing need separate decisions and implementations.

These are proposed priorities, not completed work. Optional lookup/online-store integration and multi-branch capabilities remain later/scope decisions.
