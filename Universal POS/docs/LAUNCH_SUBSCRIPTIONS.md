# Phase 6 — launch and subscriptions groundwork

## What exists now

**More → Plan ideas** is a local, read-only preview of possible plan concepts. It does not store a selection, create a trial, register a business, request payment, enable cloud features, or enforce entitlements. Pricing, limits, features and terms are not finalized. Some ideas in the preview are not implemented. The guest workspace is an unencrypted demo for fictional data only; do not enter real personal or business data.

No payment provider or production backend has been selected. The existing Google web identity prototype is separate from demo data and is not a secure business session. A plan name in the preview is not an account, a subscription, an offer or a promise of availability.

## Decisions required before launch

- Define actual plans, included capabilities, prices, billing frequency, fair-use limits, trials, renewal, cancellation, refunds, grace periods, customer communications and effective dates. Blueprint prices are examples only, not final offers.
- Select and assess a suitable payment provider and region-specific legal, tax and invoicing requirements. Confirm platform billing rules for any Android/iOS distribution; do not assume a web payment flow is permitted in native apps.
- Design account ownership, identity verification, permissions, secure backend, key management, privacy, support, recovery and audit procedures. Do not embed provider secrets or privileged keys in the client.
- Decide how offline operation, expiry and temporary connection failures affect each capability. Historical sales and inventory must never be deleted because of expiry. Ensure a supported path to view, retrieve and export data, subject to a reviewed security and privacy model.

## Requirements for a real implementation

1. A server-authoritative subscription ledger tied to an authorized business account, with versioned plan/price/terms and explicit billing, activation, cancellation, renewal, refund and expiration history. Client UI alone must never grant paid access.
2. Payment initiation through an approved provider; verify provider callbacks using the provider's current official documentation and confirm status server-to-server. Handle duplicate, delayed, out-of-order and replayed events idempotently. Never activate from a client redirect or a claimed payment alone. Keep a durable audit trail and support reconciliation.
3. Define a signed, short-lived offline entitlement bound to the correct account, business and device as appropriate, with key rotation, revocation, grace-period and clock-tampering strategies. Define safe behavior for expired, missing, corrupted or untrusted tokens and device reinstalls. These are requirements, not a built authorization mechanism.
4. Keep data protection and sync separate from payment: encryption, backup, migration and conflict handling must be implemented and verified before real data is allowed. Expiry must not silently overwrite, encrypt out of reach, or delete records; protect export and recovery from unauthorized access.
5. Build an authorized administration and support process with least privilege, verified actions, audit logging and recovery, avoiding exposure of sensitive data. Never log payment credentials or tokens.
6. Test activation, expiry, renewal, cancellation, refund, dispute and failure paths against a provider sandbox and an independently verified backend. Include duplicate/out-of-order callbacks, timeout after provider success, offline grace, clock changes, app reinstall, device loss, multiple devices, account recovery, accessibility, localization, security review and physical-device testing.

These requirements are preliminary and may change after product, technical, legal and payment-provider decisions. They do not make the current app production-ready. See [SYNC_RECOVERY_PLAN.md](SYNC_RECOVERY_PLAN.md) and [PHASE_AUDIT.md](PHASE_AUDIT.md) for related work.
