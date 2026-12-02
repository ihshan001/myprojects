# Universal POS — phased upgrade plan

This is a **proposed dependency-ordered plan**, not an implementation report, schedule, vendor selection or claim that the existing phases have been completed. It adds the product requirements in the [blueprint](../PRODUCT_BLUEPRINT.md) to the existing progress tracker in [ROADMAP.md](../ROADMAP.md). U1–U8 are workstreams, not replacements or renumberings for existing phases 1–10. Each phase may be delivered incrementally, but its exit checks are required before claiming it is complete. Work requiring a network, printer, native device or independent specialist review cannot be verified by browser unit tests alone.

## Starting point and constraints

- The browser-local demo already has individual variant stock, a combination builder, recorded split tender and change, held sales, on-screen receipts, browser print/share, sale/return movements, CSV import, label preview, and manual unencrypted backup. It also has demo cash, expense, supplier, credit and return flows. See the roadmap for details; none implies native hardware, cloud, payment processing or production accounting.
- Missing or partial: production hardening of the demo stock matrix and inactive combinations; modifiers/add-ons and recipes; production hardening of the demo Quick Bill and Quick Sale; durable receipt numbering/print retry, actual native thermal support; Google Drive/cloud backup and synchronization; registered multi-business workspaces and multi-device authorization. Current demo records and backups remain **unencrypted** and payment entries **are not processed**. Use fictional data only.
- React/TypeScript and Capacitor are selected; direct Google authentication is the intended route. No backend has been selected; Supabase is excluded. Drive, secure storage, encryption, pricing and cloud details are future proposals requiring decisions. The user has not authorized real payment processing; do not implement it as part of these upgrades.
- Production use requires financial/tax, security/privacy, accessibility, usability and native-device review. The existing [financial verification checklist](FINANCIAL_VERIFICATION.md) remains a release gate, not a claim of certification.

## Dependency and delivery map

```text
U1 shared transaction/receipt foundation ──┬─> U2 product matrix ──┬─> U4 restaurant choices ──┐
                                         ├─> U3 express checkout ─┘                            ├─> U8 KOT + recipes
                                         ├─> U5 printer workflow ────────────────────────────┘
                                         └─> U6 secure recovery + single-device cloud
                                                                      └─> U7 multi-business + multi-device
```

U2 and U3 can progress in parallel once their U1 contracts are stable. U4 needs U1/U2 for product identities and benefits from U3's shared cart. U5 needs U1's durable sale/receipt boundary; restaurant tickets need both U4 and U5. U6 needs a reviewed storage/security/key architecture and a selected backend; U7 needs U6's authenticated, idempotent synchronization and recovery. The optional U8 recipe module may be designed after U4 but must not be advertised until stock/cost policies and U1/U2 invariants are verified. Release sequence is not a promise of dates.

## U1 — Reliable local sale and financial foundations

**Maps to:** existing phases 1, 3, 4 and 7. **Dependencies:** existing transactional local store; financial policy decisions and independent review before production.

- [ ] Specify a single sale transaction contract shared by product, quick and favourite flows: immutable sale and line identities, recorded tender, tax/discount/return allocation, stock movements, receipt snapshot and cash links. Make payment status explicit; recording a method is not settlement.
- [ ] Define durable receipt identifiers and business/device-scoped offline numbering, idempotent completion, input validation and local transaction boundaries. A retry after an uncertain commit must load the existing sale, not create another. Plan migrations of old demo sales without inventing receipt numbers, tender or inventory details.
- [ ] Complete financial and audit policies: authorized void/returns, linked-expense and closed-register corrections, manual duplicate detection, credit/paid-return allocation, purchase corrections and supplier refund tracking. Search/review receipts and reprint existing snapshots; preserve historical amounts and tax. No real transfer/refund processing.
- [ ] Specify crash/restart and storage-failure handling, local integrity checks, recovery/export, accessibility and an offline/pending status appropriate to what is actually implemented. Low-battery warning only when supported and permitted. Finish independent financial, tax and security review before real use.
- **Exit:** automated invariant and stale-write tests plus crash/failure injection before/during/after commit; repeated submission and print retries produce one sale/stock movement set; old-data migration/backup restores retain correct semantics; review sign-off and native verification for any production claim.

## U2 — Flexible variants and stock matrix

**Maps to:** existing phases 2 and 8. **Dependencies:** U1 identity/movement and migration contracts.

- [ ] Harden the demo mobile matrix for existing two-axis combinations: it edits stock with totals and reasoned atomic movements. Verify production accessibility and support richer non-matrix editing for other attribute counts.
- [ ] Harden demo per-combination active/inactive status distinct from zero stock; referenced variants, stock and historical sales are retained. Prevent duplicate variant identity, and require explicit stock treatment when disabling/re-enabling. Respect price, SKU and barcode overrides; avoid ambiguous combinations.
- [ ] Harden import/export and backups for status and matrix edits (demo product CSV includes variation status, JSON backup includes saved axes); preserve legacy generated combinations. Correct exact variant sale, return and stock counts without double-counting parent totals. Cover shoes, clothing and other businesses without requiring a matrix for simple products.
- **Exit:** the 12-unit denim matrix and disabled Grey/XL scenario round-trip across restart and backup; selling Blue/S, Blue/L, Black/M leaves the correct individual quantities and total 9; zero versus disabled, invalid input, multi-axis, history and offline stale-write cases pass.

## U3 — Fast billing and a shared sale engine

**Maps to:** existing phase 3 and U1. **Dependencies:** U1; use U2 for variants when available.

- [ ] Normal mode keeps search, scan, quantity, stock and required-choice validation; optimize the path from cart to Pay without skipping correctness checks.
- [ ] Quick Bill offers accessible keypad, amount and optional description, the shared recorded-tender step and receipt. Persist a distinct manual-sale line/type; do not fabricate items, inventory or product profit. Decide and test discount/tax, credit, returns, void and classification rules. Later classification must be an explicit audited correction, not a historical rewrite or automatic invented stock deduction.
- [ ] Harden the local demo Quick Sale favourites (pin, reorder and remove products; current stock/price and variant checks use normal checkout). Add workspace-scoped favourites and restaurant modifier selection when those capabilities exist. Normal, Quick Bill and Quick Sale must use the same reliable completion/receipt engine.
- [ ] Preserve hold/resume as unpaid and non-reserving; revalidate on resume. Support saved receipts, searchable history, manual/digital/share routes and safe return to the next customer independent of network or print success. Include the Rs. 7,700 fast checkout example.
- **Exit:** automated offline and restart tests for all three modes, mixed tender, duplicate submission, favourites and held sale; manual totals do not affect stock or product profit. Conduct timed usability tests with shopkeepers on physical devices; set and review a realistic performance budget rather than claiming an unmeasured duration.

## U4 — Restaurant modifiers and add-ons

**Maps to:** existing phases 2, 3 and 8. **Dependencies:** U1 and U2 product identity; shared cart from U3.

- [ ] Add configurable option groups, required/optional and single/multiple selection, availability, defaults, add-ons and constraints. Keep product variants, options, add-ons and optional recipes distinct.
- [ ] Define a deterministic combination price/override plus extra-price, quantity, discounts, tax, refund and rounding model. Prevent missing/ambiguous pricing; snapshot choice IDs, labels, quantities and prices onto sales/receipts so subsequent edits do not mutate history. Build mobile-friendly cashier and owner flows and backup/migration validation.
- [ ] Do not deduct raw ingredients until the separate recipe module exists and is enabled. Clarify stock policy for the sold finished item where applicable.
- **Exit:** Basmati Regular/Full Rs. 450/750, Keeri Samba Regular/Full Rs. 350/600, plus egg/chicken/gravy examples calculate correctly, including edits, unavailable combinations, required selections, discounts, returns, offline restart and historical snapshots.

## U5 — Receipts, printers and local hardware

**Maps to:** existing phases 3 and 8. **Dependencies:** U1 durable sale/receipt boundary; Android native design and device access.

- [ ] Provide settings for default printer, test page, 58/80 mm, copies, automatic/manual print, business/logo/footer, compact/full lines, customer/cashier and supported cut. Native Bluetooth ESC/POS is first, USB next; Wi-Fi/network is later. A4 uses OS/PDF. Define supported printer models, permissions, connection loss and safety behavior for cash-drawer trigger.
- [ ] Persist sale before print; queue or retry the existing receipt on failure, display “Sale completed – Printing failed”, and permit history reprint. Treat a physical print's uncertain outcome honestly: label retries and do not promise exactly-once paper output. Sharing/WhatsApp is optional and never blocks checkout.
- [ ] Test Sinhala/Tamil shaping and legibility with representative printers. Where printer character support fails, evaluate bitmap rendering, memory/latency and fallback. Add bulk label printing, scanner/device integration and customer display as supported, each with explicit hardware capability checks.
- **Exit:** on supported physical Android devices/printers, test disconnected/out-of-paper/permission-denied, crash after sale, duplicate taps, restart and reprint, 58/80 mm, languages, drawer behavior and offline use; every failure preserves a single sale and usable receipt. Browser print dialogs alone are insufficient.

## U6 — Secure recovery and single-device cloud/Drive

**Maps to:** existing phases 1, 5, 9 and 10. **Dependencies:** U1 stable records, explicit production security/key decisions, direct Google authentication, selected backend. One active device per business initially.

- [ ] Choose a production local storage and encryption/key/recovery design, threat model, retention and access control. Current demo stays unencrypted unless a future explicit implementation changes it. Explain device-loss recovery and irrecoverable keys; do not equate checksum with authenticity or Google sign-in with key recovery.
- [ ] Implement and independently test a durable per-device outbox and server with unique operations, idempotent apply/ack, revisions/watermarks, retries/backoff, failure status and observability. Keep pending changes locally when offline, reconcile after reconnect, and never last-write-wins overwrite stock. Plan safe server-side scheduled backups separately from sync.
- [ ] Design Google Drive consent with least privilege. The hidden `appDataFolder` is app-managed, not a visible selectable directory; user-visible files/folders require separately evaluated consent/scope such as `drive.file`. Define manual versus automatic schedules, permissions, limitations, export and revocation. Future encrypted versioned Drive/cloud backups require a reviewed recoverable key design.
- [ ] Restore preview shows source, business, timestamps/revisions and actual counts, validates compatibility/integrity/authenticity where supported, stages safely and confirms replacement. Protect unsynced local work; compare causal history when possible and explicitly resolve incomparable or divergent states, not last-timestamp-wins. Reconcile only changes after the snapshot watermark, idempotently. Test backup export independently of sync.
- **Exit:** independent security review and real provider/native end-to-end tests for offline queue/reconnect/retry, interrupted restore, corruption, wrong/missing key, revoked permissions, lost device, stale or divergent backup and no duplicate operations or silent data loss. Background schedules are best-effort under platform constraints, not guaranteed exact timing.

## U7 — Business workspaces and multi-device

**Maps to:** existing phases 5, 9 and 10, with later branch work. **Dependencies:** U6 authenticated cloud, recovery and sync; explicit scope/permissions decisions. Single-device initial release is the default until this phase is proven.

- [ ] Add business workspace membership and switcher for one Google account with isolated product, inventory, sales, customers, staff, settings, reports, devices, backups, sync queues and entitlements. Preserve guest workspace explicitly and provide confirmed migration without cross-business leakage. Per-business subscription is a proposal; pricing and entitlement rules are undecided and no payment processing is included.
- [ ] Add time-limited invitations via QR/code, owner approval, role assignment, device registration, last sync, device-specific activity/sales, removal and lost-device revocation; allow each employee to use their own account. Define what happens when an offline device has not received revocation and how cached permissions expire.
- [ ] Reconcile individual stock movements and sales with unique device/transaction IDs and idempotency. Flag negative stock/oversell rather than hiding it. Evaluate optional allocations with stock ownership, release/reallocation and device-loss rules; do not claim reconciliation itself prevents offline overselling. Branch association and transfers need a separate later scope.
- **Exit:** multi-account/workspace isolation, invitations, stale/offline permissions and revoked devices tested; 10 minus independent sales of 2 and 3 reconciles to 5 exactly once; intentional concurrent oversell is visible and resolvable; cross-device conflict, replay, recovery and branch-boundary scenarios pass in realistic network/device tests.

## U8 — Optional restaurant operations

**Maps to:** existing phases 3, 8 and 10. **Dependencies:** U4 modifiers and U5 printer work for KOT; U1/U2 stock/transaction contracts for recipes. These modules are optional for restaurant businesses and must not burden retail flows.

- [ ] KOT: order/table/time, items, portions, modifiers and kitchen notes, routing to a kitchen printer separately from the customer receipt. Define order commit, modifications, cancellations, ticket revisions and reprints. A printer retry must not create another sale/order; mark possible duplicate physical tickets.
- [ ] Optional recipe/BOM: ingredient units, per-portion yield, quantities, add-on consumption, substitutions, waste, corrections/returns and missing/negative stock policy. Deduct using auditable movements at an explicitly decided lifecycle event. Cost/report treatment requires independent accounting review.
- **Exit:** on physical printers and offline devices, ticket failures/retries and order changes are distinguishable; ingredient consumption and reversal are atomic/idempotent under restart and double-submission, with variant/portion tests and no deductions when the module is disabled.

## Decisions and release controls

Before each dependent phase, document owner approval for: quick-sale tax/return/classification rules; modifier price precedence; receipt numbering and applicable tax rules; supported printer hardware; future encryption/key custody and recovery; backend and Drive scopes; conflict and offline authorization policies; per-business entitlements and pricing; and the boundaries of any later stock allocation or recipe module. Obtain qualified financial, privacy and security reviews and test with Sri Lankan shopkeepers before calling the system production-ready. The illustrative prices, examples and architecture are not final commercial or legal decisions.

### Local multi-item counts (partial Phase 8)

- [x] Demo-only whole-unit sessions record up to 100 selected simple products or variations, including matching counts, with linked adjustments, JSON backup validation and stale-tab protection.
- [ ] Add durable draft/lifecycle controls, staff permissions and attribution, independent review, reports, retention and production reconciliation; support specialist stock units without weakening current whole-unit invariants. Local records remain unencrypted and no stock is reserved.

### Demo Quick Sale favourites

Sell → Manage favourites saves up to 50 product references in display order. Tiles use the existing cart, live product prices, active status, stock checks and variation picker; pinning never reserves stock or finalizes a sale. References and order survive JSON backup, and stale-tab saves are rejected. Deleting an otherwise-unused product removes its pin. CSV does not include favourites. This is an unencrypted local demo, separate from amount-only Quick Bill and not a production multi-workspace implementation. Older versions may not accept newer backups containing favourites.

### Quick add and browser receipt layout (demo)

Sell → Quick add creates a simple product with nonzero whole-unit opening stock and then adds one to the existing basket after a successful workspace save. Unknown barcode creation uses the same path. This is not amount-only Quick Bill, not automatic product lookup and not a completed sale; abandoning the basket does not undo the saved product. More → Printing & receipts offers a local 58 mm, 80 mm or A4 content layout and a sample browser test print. The operating system and browser control device and paper selection; no native printer connection, automatic print or print-status detection is implemented. Settings and backups remain unencrypted.

The demo Quick Bill now records a distinct manual sale, optional description/customer and one recorded payment without stock movements. Tax, discounts, credit, void and refunds for manual bills remain unsupported. The completion shares tender validation and cash-register linking but requires further production policy and security review.
