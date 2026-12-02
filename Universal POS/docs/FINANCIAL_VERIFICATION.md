# Financial verification: demo scope and production gates

This is an engineering test record and release checklist, **not an accounting opinion, compliance assessment or production certification**. Use fictional data only. Records and backups are unencrypted. Payment methods are recorded but money is not processed or verified.

## Implemented demo policies

- Amounts use integer Sri Lankan cents. Return pricing allocates sale discounts and tax proportionally by returned unit with deterministic rounding.
- A return on credit reduces the outstanding debt first. The operator enters the cash component of the paid remainder; the rest of that remainder has no method allocation. A zero cash amount is the default, not proof that a noncash refund occurred. Older records with no cash allocation remain unspecified.
- While a register is open, newly recorded cash sales (net of change), credit repayments, expenses, supplier payments/refunds and explicitly specified cash customer refunds receive a source-linked movement in the same local snapshot. Outside an open session, no movement is recorded or backfilled. Manual duplicates are possible despite same-type-and-amount warnings and an explicit confirmation. An unlinked manual movement can be reversed once in the same open session with a reason. Linked movements and closed sessions are not corrected by the manual workflow; closed sessions are not rewritten.
- Cancellation reverses the entire purchase's stock if enough remains, with reason and reversing movements. Payments already recorded become supplier refunds due, which may be recorded in installments. Correct an invoice by cancelling and recording a replacement. This is not a general debit/credit-note or partial correction system.
- Linked expense amounts and methods cannot be changed. A reasoned full reversal preserves the expense and records a negative report event on the reversal date. The original session is adjusted only if it is still open; a closed or different session is never rewritten. A reversal corrects a mistaken record and is not evidence of a cash refund. Other corrections and authorization workflows remain incomplete.
- Export/import validates relationships and numeric bounds and checks accidental file corruption. A checksum is not authentication. Timestamps and local storage do not provide tamper-proof audit evidence; aggregate validation is not a full chronological financial ledger.

## Required before production use

1. Independent review and approval by qualified Sri Lankan accounting/tax professionals of debt-first allocations, treatment of paid refunds, cancellation versus supplier credit notes, discount/tax rounding, reporting and relevant laws. Establish approved policies and golden reconciliation examples, including mixed tenders and historical periods.
2. Independent end-to-end reconciliation against a trusted ledger: sales, returns, cash, receivables, payables, inventory and tax, with opening/closing balances and cross-period adjustments. Test concurrency, import, recovery, corruption, timezone boundaries and failures on actual supported devices.
3. Design append-only correction and authorization workflows for all financial records, including linked expenses and closed sessions; staff identity, audit integrity, manual-duplicate prevention, clear supplier credit-note/partial return handling and noncash refund allocation. Existing history can have no register links and older return cash methods can be unknown.
4. Production security, privacy, data retention and access control; durable backups and restoration drills. Current unencrypted demo is not suitable for real data.
5. Verify target-device offline storage limits, crash recovery, native builds, printers and accessibility. No real-world payment settlement or payment-provider reversal is implemented or claimed.

Expense files, supplier profiles and exported statements are unencrypted demo data. Supplier edits retain prior profiles but this local history is neither tamper-proof nor staff-attributed. The expense attachment limit is 250 KB per expense, and the whole backup is limited to 10 MB.
