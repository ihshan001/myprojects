# Phase 5 — sync and recovery groundwork

## Current state

This is an unencrypted fictional-data demo. The demo workspace is not sent to a server, no background synchronization runs, and Google sign-in does not connect the demo to an account. The optional web sign-in prototype communicates with Google when configured and used. The IndexedDB workspace is a single local snapshot, not an event journal or a sync queue. The manual JSON backup is unencrypted, its checksum is not authentication, and it must be stored separately. Do not enter real business or personal data.

A reset or manual restore atomically stores the previous workspace as one local checkpoint alongside the replacement. From **More → Demo backup**, the user can confirm recovery before any subsequent saved change. A successful later save deletes the checkpoint; another reset or restore replaces it with the workspace immediately preceding that operation. Recovery itself consumes it and increments the local revision. Stale tabs cannot replace or recover over a newer revision. A failed transaction must leave the original workspace and checkpoint unchanged. The checkpoint can be lost with browser storage, is not independently encrypted or exported, and can increase quota usage. It is not a substitute for a separate backup.

## Before enabling real synchronization

These are design requirements, not implemented features or a selected backend:

1. Establish a secure authenticated business workspace and device registration with explicit authorization, account recovery and a secure key-management design. Google identity alone is not an authorization, storage or recovery system. No Supabase dependency is assumed.
2. Replace or extend snapshot storage with a durable operation journal. Persist each supported domain change and its stable operation ID atomically with the local state update. Define event schemas and migration rules; do not invent a sync history from old snapshots.
3. Introduce a server protocol with scoped operation IDs, transactional deduplication, durable acknowledgements, replay-safe retries and explicit protocol/version compatibility. A timeout after server commit must not duplicate a sale. Retain pending operations until a verified acknowledgement is durably stored.
4. Model inventory with immutable movements and reconcile conflicts explicitly; never resolve concurrent offline sales by blindly overwriting stock with a last-writer snapshot. Specify oversell handling, returns, reversals, partial failures, and human review of unresolved conflicts. Test concurrent devices and server restarts.
5. Define how reset, local restore, old backups, device loss, reinstalls and account recovery affect workspace identity and pending operations. A restored snapshot must not silently replay old sales or overwrite a newer cloud workspace; provide an explicit, authenticated recovery/fork workflow.
6. Design encryption for local storage and backups, protected keys, authenticated cloud transport and storage, access revocation and key recovery before using real data. Avoid logging sensitive contents. Verify behavior under quota exhaustion, offline interruptions, corruption, crashes and native device lifecycle events.
7. Provide clear status for unsent, acknowledged, retrying and conflicted changes only when backed by real durable state; internet connectivity alone does not mean data is synced. Independently verify backup restore and recovery, including on physical devices.

The web demo's temporary checkpoint and single-device stale-tab protection do not satisfy these requirements. Native builds, devices, cloud storage and end-to-end sync remain unverified.
