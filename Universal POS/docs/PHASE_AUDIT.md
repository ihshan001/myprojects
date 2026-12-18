# Universal POS — phase review

Review date: 2026-12-01. Phase 6 status was subsequently updated when the preview was added; test counts below describe the earlier review. This assesses the local demo against the phased product blueprint; it is not an independent security audit, tax assessment, production certification or a claim that a phase is fully complete. The [roadmap](../ROADMAP.md) tracks detailed items.

## Status and missing work

| Phase | What is present in the demo | Important missing or unverified work |
| --- | --- | --- |
| 1 — Foundation | Guest onboarding, shared UI, transactional local IndexedDB snapshot, stale-tab rejection, unencrypted manual backup, web-shell offline cache after first load, Android scaffold and direct Google web identity prototype. | Encrypted local storage and secure backup/recovery; real registered workspaces and sessions; configured end-to-end Google authentication; full Sinhala/Tamil localization and review; native Android build/device and iOS. |
| 2 — Inventory | Simple/variant items, product attributes, stock movements, codes, CSV import/export, and a web camera demo. | Weighted quantities, individual serial numbers, expiry/batch rules, wider spreadsheet support, real scanner/camera/printer tests and native integrations. |
| 3 — Sales | Offline demo checkout, discounts, split-tender records, simple tax, held baskets, history, full and partial returns with optional restocking, browser receipt actions. | Customer credit, payment-provider transactions/refunds, comprehensive tax configuration and compliance, generated PDF and native/Bluetooth printing, device reliability testing. |
| 4 — Business management | Fictional customer directory and linked purchase history, basic date-filtered sales/payment summary. | Credit and repayments, suppliers and purchases, expenses, cash register, inventory and more detailed reports/exports. |
| 5 — Sync/recovery | A temporary local checkpoint for reset/restore and a design plan. | No durable sync queue, server, retries, conflict reconciliation across devices, cloud backup, account recovery, subscription validation or native lifecycle verification. A local checkpoint is not cloud recovery. |
| 6 — Launch | Started with a read-only, offline preview of possible plan concepts and a launch checklist. | Final plan and price decisions, billing, subscriptions, access controls, administration and production readiness testing. |

No phase above should be treated as production-complete. Suggested blueprint technologies and pricing are not finalized decisions. See [SYNC_RECOVERY_PLAN.md](SYNC_RECOVERY_PLAN.md) for constraints before enabling real synchronization.

## Fixes and checks in this review

- The sales-summary line now says **Sales after discounts, incl. tax** rather than “Gross sales”; discounts are informational and are not subtracted a second time.
- Local snapshot loading and writing now reject invalid sale quantities, unknown refund references, excessive cumulative return quantities and refund sums above a sale's total. Corrupt legacy and IndexedDB records are left in place, rather than silently replaced. These checks are targeted safeguards, not complete schema or authenticity validation.
- Added regression tests for those cases and a discounted/taxed report. Added an offline two-tab browser test for stale-write rejection.
- Updated Vitest to address previous critical Vitest/Tinypool advisories. This raises the supported Node versions to 22.12+ in the 22.x line, 24.x, or 26+.
- On 2026-12-01, `npm audit --omit=dev` reported zero vulnerabilities. The full audit reported **four development dependency advisories** (three moderate, one high) involving the Capacitor CLI dependency tree, including `tar`. They were not resolved in this review; native dependency upgrades require compatibility and Android build testing. Audit results change over time. Do not expose development/test servers to untrusted networks.

## Verification performed

- Clean dependency installation (`npm ci`), production web build, and Android web-asset sync succeeded.
- 70 Node/domain tests, 10 simulated UI tests, and 19 Chromium browser tests passed. Browser coverage includes offline checkout, returns, recovery and stale writes across two tabs.
- Android asset sync does not build an APK or exercise a native device. The sandbox lacks the JDK, Android SDK and adb needed for the native checks. Other browser engines and real peripherals were not tested in this review.
- Web build emits dependency annotation and bundle-size warnings. Production dependency audit found no advisories at the time of this review; the development advisories described above remain.

## Priority before real use

1. Design and implement encrypted storage and secure backup/recovery, with key management and real-device failure testing. Until then use fictional data only. Browser/app data and backups are unencrypted; the backup checksum is not authentication.
2. Verify Android builds and devices, offline restarts and storage failures, physical peripherals, and the configured Google sign-in flow. Chromium emulation and Capacitor asset sync are not native verification. iOS is not scaffolded.
3. Define supported tax, returns, credit and payment workflows with appropriate local requirements; implement and test them before recording real transactions.
4. Implement the outstanding inventory and business-management capabilities as needed, then design a durable, idempotent, authenticated sync protocol without blind last-writer-wins stock replacement.
5. Resolve remaining dependency advisories, run CI, and perform security, accessibility, localization and production-readiness reviews. No GitHub Actions workflow is included or verified on GitHub.

Manual backups and recovery checkpoints are both local demo mechanisms and unencrypted. Manual backups have a 10 MB limit; checkpoints are lost with device storage and are removed after the next saved change. No real payments are processed.
