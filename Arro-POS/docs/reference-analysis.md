# Reference analysis — Khazana POS 3.7.0 → Arro POS

This document records what was learned from the reference APK (`Khazana_3.7.0.apks`)
and, for each finding, **the decision** taken for Arro POS. It is the evidence
trail for feature parity. Nothing here is code, artwork, wording or data copied
from the reference app — only observed behaviour and structure, re-implemented.

---

## 1. How the reference was inspected

| Step | Tooling | Output |
| --- | --- | --- |
| Split APK unpack | `unzip` | `base.apk`, `split_config.arm64_v8a`, `split_config.en`, `split_config.xxhdpi` |
| Manifest & permissions | `androguard` 4.1.4 (Python venv) | package, version, SDK levels, components |
| JS bundle | `assets/index.android.bundle` (Hermes v98, 27.9 MB) | route table, template fragments, service list |
| Route inventory | regex over the decoded bundle | 148 `expo-router` screens |
| Receipt templates | marker mining around HTML/CSS fragments | thermal + A4 layouts |
| Platform inventory | DEX strings, `assets/app.config` | EAS project id, scheme, splash colour |

`hbctool` only supports HBC ≤ 76, so the bundle could not be fully
disassembled; findings are limited to what is observable in the raw bytecode
strings (route paths, HTML/CSS, config keys). This was sufficient for structure,
not for logic — which is why every calculation in Arro POS was designed from
first principles (see `docs/decisions.md`).

---

## 2. Platform facts observed

| Property | Reference | Arro POS |
| --- | --- | --- |
| Package | `com.khazana.pos` | `com.arro.pos` |
| Version | 3.7.0 (versionCode 26) | 1.0.0 (versionCode 1) |
| minSdk / target | 24 / 36 | Expo SDK default (24+) |
| Framework | React Native + Expo, `expo-router` file routes | same stack, own code |
| JS engine | Hermes | Hermes |
| Deep-link scheme | `khazana` | `arropos` |
| Splash | `#1D254C` | warm terracotta `#C8553D` (own brand) |
| i18n | 23 languages incl. Sinhala, Tamil, Arabic | 4: English, Sinhala, Tamil, Arabic (user requirement) |

### Permissions observed and what Arro POS does with them

| Permission | Reference use | Arro POS |
| --- | --- | --- |
| `CAMERA` | barcode scan, product photos | kept — barcode + photo |
| `BLUETOOTH*` | ESC/POS thermal printers | kept (declared; printing path is PDF/share today) |
| `READ_CONTACTS` | customer import | **removed** (not needed; fewer permissions) |
| `ACCESS_*_LOCATION` | storefront / delivery | **removed** (billing is location-independent) |
| `USE_BIOMETRIC` | app lock | not used in v1 |
| `POST_NOTIFICATIONS` | reminders | not used (WhatsApp share instead) |
| `SYSTEM_ALERT_WINDOW` | floating widget | **removed** |
| Billing / RevenueCat | subscriptions, paywall | **removed** — Arro POS is free, no account, no ads |

> Decision: Arro POS requests the minimum: camera, Bluetooth (for future
> printer work) and vibration. Everything removed above is either unnecessary
> for the promised feature set or an anti-feature for an offline shop tool.

---

## 3. Screen inventory and coverage

The reference has 148 routes. Many are SaaS/cloud surfaces that conflict with
the "no account, offline-first" requirement. Below is the mapping.

### 3.1 Billing core — implemented

| Reference route | Arro POS route | Notes |
| --- | --- | --- |
| `(tabs)/index` | `app/(tabs)/index.tsx` | today's takings, dues hero, quick actions |
| `(tabs)/sales` | `app/(tabs)/bill.tsx` + `app/sale/[id].tsx` | live bill, then sale detail |
| `cart` | `app/cart.tsx` | full-screen cart, line editing |
| `invoice-new` | `app/(tabs)/bill.tsx` | new bill is a tab, not a modal stack |
| `held-sales` | `app/held.tsx` | park / recall |
| payment sheet | `app/payment.tsx` | cash, card, QR, bank, credit, split |
| receipt | `app/receipt/[id].tsx` | preview + print + PDF + WhatsApp |
| `customers` | `app/(tabs)/customers.tsx` | dues hero, ageing, reminders |
| customer detail | `app/customer/[id].tsx` | statement ledger |
| `dues` | `app/dues.tsx` | ageing buckets, settle |
| `(tabs)/products` | `app/(tabs)/products.tsx` | search, categories, quick stock |
| product form | `app/product/[id].tsx` | units, VAT, stock history, image |
| `day-book` | `app/day-book.tsx` | collections by method, expenses, net cash |
| `reports` | `app/reports.tsx` | trend, top products, P&L, VAT, stock |
| `expense-form` / `expenses` | `app/expenses.tsx` + day book | one ledger, two entry points |
| `stock-history` / `stock-value` | `app/inventory.tsx`, product history | no warehouse transfers in v1 |
| `import-*` | `app/import.tsx` | CSV paste/file → preview → commit |
| `backup` | `app/backup.tsx` | JSON export/import, confirm-gated |
| `activity-log` | `app/activity.tsx` | local audit trail |
| `settings-*` (9 screens) | `app/settings.tsx` | one scrolling screen with sections |
| `onboarding` | `app/onboarding.tsx` | shop name, currency, VAT, sample data |
| `low-stock` (dashboard card) | `app/low-stock.tsx` | restock +10 shortcut |
| `(tabs)/more` | `app/(tabs)/more.tsx` | menu into everything above |

### 3.2 Deliberately out of scope for v1

| Reference area | Why not in v1 |
| --- | --- |
| `login`, `auth/email`, `account`, `subscription*`, `addon`, `pro`, `paywall` | Arro POS needs no account and has no paid tier (§ non-negotiables) |
| `sync`, `gst-api`, `zatca`, `myinvois`, `tds`, `vat-return`, `send-to-ca` | online compliance integrations; Arro POS is offline-first with local VAT reporting |
| `online-orders`, storefront, `join/[token]`, `distributors` | marketplace/network features requiring a server |
| `purchase-orders`, `purchase-return`, `receive-stock`, `suppliers`, `pay-claims` | supplier procurement — planned for v2 (schema already has `supplier` + `contact_payment`) |
| `challans`, `estimates`, `offers`, `recurring`, `loyalty`, `greetings`, `templates` | estimates *are* supported (status `estimate`); rest planned |
| `challans`, `print-labels`, `print-kit`, `serials`, `wastage`, `stocktake`, `expiry`, batch tracking | specialist retail flows, planned |
| `staff` + PIN, `app-lock`, `biometric` | single-operator shops in v1 |
| `languages` screen (23) | language picker lives inside Settings and Onboarding |
| `help`, `support`, `soon`, `alerts`, `diagnostics`, `recycle-bin` | not needed offline |

> **UX parity, not checklist parity.** Everything a shopkeeper needs to open
> the app, bill a customer, take cash or credit, print/share a receipt, chase
> dues, and close the day exists. The removed items are either network-dependent
> or paid-tier features, and both are excluded by the spec.

---

## 4. Interface patterns worth matching

Observations from the reference that shaped the Arro POS UX:

1. **Billing is a tab, not a modal.** The reference keeps a persistent cart tab —
   Arro POS does the same (`(tabs)/bill`), with the cart expandable full-screen.
2. **Dues are promoted, not buried.** The reference surfaces receivables on the
   dashboard and has a dedicated dues screen with ageing buckets. Arro POS keeps
   that (hero card + `dues` + per-customer statement).
3. **Hold/recall is a first-class action.** Parked bills are listed, resumable
   and deletable.
4. **Payment is a sheet with method chips and quick cash amounts.** Arro POS adds
   split payments and cash rounding on top.
5. **Receipts are shared as PDF/WhatsApp, not only printed.** Thermal 58/80mm and
   A4 layouts are produced from one model.
6. **Product form covers unit, VAT, stock tracking and images** in a single
   screen; stock adjustment is inline on the product row.

---

## 5. Receipt design

The reference bundle contains two receipt renderers: a compact thermal template
(58/80mm, monospaced columns, dashed rules) and an A4 invoice grid. Arro POS
implements its **own** renderer (`src/core/receipt.ts`) with the same
capabilities:

- 58mm, 80mm and A4 page setups via `@page`
- shop identity block: name, address, phone, VAT number, **TIN**
- per-rate VAT summary lines (the tax is never a single opaque number)
- payment methods and change
- balance due for credit bills
- footer message (configurable)
- plain-text rendering for WhatsApp sharing
- HTML escaping of every user-supplied string

No CSS, markup or wording from the reference was reused.

---

## 6. Language decision

The reference ships 23 languages. The user explicitly narrowed Arro POS to
**English, Sinhala, Tamil and Arabic** (Arabic being the only RTL script). The
locale layer is key-based (`src/i18n/locales/*.ts`), so adding more later is a
translation task, not a code change. A CI check (`scripts/check-i18n.mjs`)
enforces that every locale has exactly the same keys and the same
`{placeholders}` as English.

---

## 7. What "same app" means here

| Dimension | Target |
| --- | --- |
| Screens a shopkeeper uses daily | ✔ parity |
| Billing rules (VAT, discounts, credit, rounding) | ✔ parity, independently implemented and unit-tested |
| Receipt formats | ✔ 58/80mm/A4 + WhatsApp |
| Currency | LKR default (`Rs`), 20+ currencies selectable |
| Offline behaviour | ✔ stronger — no network calls at all |
| Money model | integer minor units (the reference stores floats in places; Arro POS does not) |
| Brand assets, copy, code | ✖ none reused |
