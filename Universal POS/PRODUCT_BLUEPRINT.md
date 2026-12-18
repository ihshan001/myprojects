# Universal Mobile POS System – Product Concept & Feature Blueprint

> **Updated technology decision:** Use React/TypeScript with Capacitor and Google Identity Services; the future cloud backend is not yet selected. The original Flutter-oriented mobile stack below has been revised accordingly.

> **Scope and status:** This is a product concept, not a statement that every feature exists. The current browser demo stores records and backups **unencrypted**, uses fictional data and records payment methods without processing or verifying payments. Encrypted Drive/cloud backup and secure production storage below are **future proposals**, not current capabilities or an instruction to change the demo now. Provider, security, recovery and billing decisions remain open. See [ROADMAP.md](ROADMAP.md) and the [upgrade phase plan](docs/UPGRADE_PHASE_PLAN.md) for progress and dependencies.

> **Product vision:** One system. Every shop. Even without internet.
>
> **Design principle:** A shopkeeper shouldn't have to learn a complicated POS system. The system should adapt to the way their shop works.

Universal POS is envisioned as an offline-first, mobile-first system for small and medium-sized businesses in Sri Lanka. A clothing shop, grocery store, mobile phone shop and jewellery shop do not manage products in the same way, but they all need to manage products and stock, make sales, record payment methods, print or share receipts, track income and expenses, and understand how their business is performing.

Build one central POS engine, then use business-specific configurations to make it feel like a POS designed specifically for each shop. These are configurations of one application, not separate applications.

## 1. Product vision

Organize the experience around three practical priorities: **flexible products**, **extremely fast billing** and **reliable business data management**. Offline operation, accessible design and responsible recovery underpin all three.

- **Target market:** Small and medium-sized businesses in Sri Lanka.
- **Platform:** Mobile-first application, with Android as the initial priority.
- **Business model:** Free limited guest experience and paid yearly subscription.
- **Core selling point:** Fully functional offline POS with flexible product management.

### Target businesses

| Business | Relevant needs |
| --- | --- |
| Clothing & fashion | Sizes, colours, brands, styles |
| Grocery & supermarkets | Weight, quantity, expiry, stock |
| Mobile phone shops | IMEI, serial numbers, warranties |
| Computer & laptop shops | Specifications, serial numbers |
| Stationery shops | Units, packs, individual items |
| Jewellery shops | Weight, purity, making charges |
| Cosmetics & perfumes | Brands, sizes, batches |
| Bakeries & sweet shops | Quantity, weight, daily stock |
| Restaurants & cafés | Configurable portions, modifiers, add-ons and optional kitchen tickets |

## 2. User access and registration

### A. Guest mode — free access

People should be able to try the system without creating an account. Guest users can:

- Explore the POS dashboard and browse sample products.
- Try adding products and test the checkout process.
- Generate sample receipts and explore reports using sample data.
- Experience business-specific product management.

Limitations:

- Data stays on the device.
- No cloud backup or multi-device synchronization.
- Limited number of products and sales.
- No full business management features.

**Important:** Guest mode should use a separate demo environment. Users shouldn't accidentally mix real business information with demo data.

### B. Google account registration — free account

Allow users to register or sign in using Google.

Registration flow:

1. Open application.
2. Welcome screen.
3. Choose how to continue: **Continue with Google** or **Continue as Guest**.
4. Business onboarding: business type, currency and preferences.
5. Free account experience with limited features and product allowance.
6. Upgrade to yearly subscription to unlock the complete POS.

Google authentication requires an internet connection for the initial login. After successful authentication, the app should retain a secure session so the user can continue working offline.

### C. Paid account — full access

Once the subscription is activated:

- Unlimited or plan-defined product capacity.
- Full inventory management and unlimited sales within fair-use limits.
- Advanced reporting and report exports.
- Barcode and QR support and business-specific features.
- Data backup and cloud synchronization.
- Customer and supplier management.
- Full offline functionality.

Avoid depending on an active subscription check every time the user opens the app. Subscription status should be securely cached and periodically revalidated when internet becomes available.

## 3. Smart business onboarding

Don't give every shopkeeper the same complicated setup process. Ask what kind of business they operate.

### Step 1 – Select business category

- Clothing & Fashion
- Grocery & Supermarket
- Mobile Phones & Accessories
- Computers & Electronics
- Stationery & Books
- Jewellery
- Cosmetics & Beauty
- Bakery & Food
- Hardware
- Other

### Step 2 – Business details

- Business name.
- Owner's name.
- Phone number.
- Business address.
- Logo (optional).
- Preferred language.

### Step 3 – Business preferences

- Currency: LKR by default.
- Language: English, Sinhala or Tamil.
- Date format.
- Receipt preferences.
- Tax settings, if applicable.
- Measurement units.

### Step 4 – Initial inventory setup

Offer three options:

1. Add products manually.
2. Import products using a spreadsheet.
3. Start with an empty inventory and add products later.

### Step 5 – Complete setup

Show “Your shop is ready!” and take the user directly to the POS dashboard. Don't force users to complete every setup field: allow optional steps to be skipped and configured later.

## 4. Business-adaptive product management

This is the heart of the system. Use a flexible product structure for simple products, products with multiple variants, products with technical specifications, and products sold by weight or measurement.

### A. Universal product structure

| Field | Purpose |
| --- | --- |
| Product name | Name of the item |
| Category | Product classification |
| Brand | Optional brand |
| Description | Optional details |
| Cost price | Purchase price |
| Selling price | Customer price |
| Stock quantity | Available stock |
| Barcode | Existing or generated |
| SKU | Internal product reference |
| Variants | Sizes, colours, models, etc. |
| Product image | Optional image |
| Status | Active / inactive |

Not every product needs every field. Show only relevant fields based on the business type and product configuration.

### B. Product variants

Example product: **Signature – Olive Pattern Shirt**, Rs. 3,500; brand: Signature. It has multiple variants: colours Olive, Black and Navy; sizes S, M, L, XL and XXL. Each colour and size combination can have its own stock, SKU and barcode.

Support:

- Multiple variant types and multiple values under each type.
- Different stock quantities and prices for each combination where required.
- Different barcodes and variant-specific SKUs.
- Variant images, if needed.

| Colour | Size | Stock | Price (Rs.) |
| --- | --- | ---: | ---: |
| Olive | S | 5 | 3,500 |
| Olive | M | 10 | 3,500 |
| Olive | L | 8 | 3,500 |
| Black | M | 4 | 3,500 |
| Black | L | 7 | 3,700 |
| Navy | XL | 3 | 3,500 |

The product is one product, but its variations are individually tracked inventory items.

### C. Different businesses, different product fields

The product creation screen should adapt to the selected business category:

- **Clothing:** Size, colour, material, brand; variant-level stock and pricing; SKU/barcode per size and colour.
- **Mobile phones:** Brand, model, storage, RAM, colour; IMEI and serial number tracking; warranty duration and supplier.
- **Grocery:** Unit, weight, volume, pack size; optional expiry date and batch tracking; purchase and selling price.
- **Jewellery:** Weight, purity, material; making charges; item-specific pricing and certificates.
- **Computers:** Processor, RAM, storage, GPU; serial numbers; warranty and specifications.

Make fields configurable rather than hardcoded into separate product tables. Shops should also be able to add custom fields: for example, material for a shoe shop or fragrance type and bottle volume for a perfume shop.

### D. Clothing: an editable stock matrix

**Example — Classic Denim Jeans:** Brand Signature, selling price Rs. 4,500, cost Rs. 3,000. The product has Colour (Blue, Black, Grey) and Size (S, M, L, XL); the owner defines attributes once and generates the combinations rather than entering each separately.

| Colour | S | M | L | XL | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Blue | 3 | 0 | 2 | 1 | 6 |
| Black | 2 | 2 | 1 | 0 | 5 |
| Grey | 0 | 1 | 0 | 0 | 1 |
| **Total** | **5** | **3** | **3** | **1** | **12** |

The planned mobile-friendly matrix edits quantities, shows row, column and overall totals, validates input and commits changes with stock movements and reasons. Parent stock is derived or reconciled from the individual enabled and disabled historical variant records, never an independent replacement for variant balances. A zero-stock cell is different from a **disabled/nonexistent** combination such as Grey XL: disabled cells cannot be newly sold, yet referenced historical variants and movements must remain intact. Enable or disable without silently deleting sales history; reopening an existing combination must not create duplicate identities. Price, SKU and barcode may be overridden per combination. Support more than two attributes through an accessible alternative to the two-axis view.

Selling Blue/S, Blue/L and Black/M deducts one from each exact variant, preserves their sale-line identities and leaves nine total units. Do not deduct merely from an aggregate product count. Combination generation, the two-axis stock matrix and inactive variation status now exist in the local demo; production hardening and broader matrix workflows remain planned.

### E. Restaurant options, add-ons and optional recipes

Distinguish **stock-keeping variants** (separate inventory items, such as jeans colour/size), **modifier groups/options** (choices such as rice type and portion), **add-ons** (optional priced extras) and **recipes/BOM** (an optional later link to raw ingredients). A modifier selection alone must not imply ingredient deduction.

For a Rice product, configure a required Rice type (Basmati or Keeri Samba), required Portion (Regular or Full), and optional extras (fried egg +Rs. 100, extra chicken +Rs. 250, gravy +Rs. 50):

| Rice type | Regular | Full |
| --- | ---: | ---: |
| Basmati | Rs. 450 | Rs. 750 |
| Keeri Samba | Rs. 350 | Rs. 600 |

The owner configures combination prices and additional prices; for example Basmati Regular with no extras is Rs. 450 and with egg is Rs. 550. The implementation must define whether a combination price replaces a base price and how add-on deltas, discounts and tax are applied, validate unavailable combinations and reject incomplete required choices. Required/optional, single/multiple selection, limits, default choices, availability and pricing should be configurable without forcing restaurant owners through a clothing-style stock matrix. Record selected labels, identifiers, quantities and price snapshots on the cart, finalized sale, receipt and any kitchen ticket so later configuration changes do not rewrite history.

Optional recipes/BOM are a distinct later module with ingredient units, quantities, yield, substitutions, waste and approved negative-stock/return rules. Ingredient deductions must be atomic with the order/sale policy, use stock movements, survive offline retries and be reviewed for costing. Until then, do not claim raw ingredients were deducted or report ingredient-level profit.

## 5. Barcode and QR code system

This should be a main selling point. A shopkeeper should be able to add products without spending hours entering information.

### A. Scan existing barcodes

The user scans an existing barcode using the phone camera. The system:

1. Reads the barcode.
2. Checks whether it exists in local inventory.
3. If found, opens the existing product.
4. If not found, offers to create a new product and lets the shopkeeper enter its details.

Don't promise that every scanned barcode automatically identifies the product: a barcode often identifies a product code, not its complete description or price. Optional online product lookup can be added later.

### B. Generate barcodes and QR codes

If a product doesn't have a barcode, the POS should generate one:

- Generate unique internal product codes.
- Generate barcodes for individual products or variants.
- Generate QR codes as an alternative.
- Print labels with product name, price and code.
- Scan generated codes during checkout.

QR codes and barcodes are different code formats and should be supported separately. Also support external Bluetooth barcode scanners that behave like keyboards.

## 6. POS checkout – the most important screen

Checkout should be extremely fast: a shopkeeper should be able to complete a sale in seconds without navigating through five screens.

### Main checkout functionality

- Search products by name and scan barcode or QR.
- Add products to cart and select size, colour or other variants.
- Change quantities and remove products.
- Apply item discounts and bill discounts.
- Calculate subtotal, applicable taxes and final amount.
- Select payment method, complete sale and generate receipt.

### Payment methods for Sri Lanka

Support cash, card, bank transfer, QR payment, other/custom payment methods and split payment.

Example: a customer purchases goods worth Rs. 8,500.

| Payment method | Amount (Rs.) |
| --- | ---: |
| Cash | 5,000 |
| Card | 2,000 |
| Bank transfer | 1,500 |
| **Total** | **8,500** |

Calculate amount received, balance to pay, change to return and outstanding credit if the sale is allowed on credit.

**Offline payments:** The system records the payment method and amount. It must not claim that a bank or card transaction has been successfully verified when it cannot contact the payment provider.

### Checkout shortcuts

- Quick cash payment and exact amount.
- Hold sale and resume held sale.
- Cancel sale with permission.
- Add a customer during checkout.
- Optionally quick-add a new product without leaving checkout.

### Three checkout modes, one sale engine

| Mode | Purpose | Stock and reporting |
| --- | --- | --- |
| Normal POS | Search, scan, choose exact variants/options and quantities | Item-level stock movements and product reporting where applicable. |
| Quick Bill | Numeric keypad, enter amount and optional description, then payment and receipt | A distinct manual sale: no invented products, stock deduction, product-level profit or item classification. |
| Quick Sale | Owner-configured favourites/pinned product tiles; tap to add, prompting for required variants/modifiers | Same accurate item handling as normal POS. |

All modes share totals, discounts/tax policy, recorded tenders, unique sale identity, local commit, receipt, returns, permission and reporting rules. Quick Bill includes a receipt and can be reviewed/classified later; a later classification is an auditable separate correction, not a silent rewrite of the original sale, invented stock movement or profit. Amount, description, limits, tax/discount treatment, credit, void and partial-return rules need explicit decisions and tests before release. Quick-sale favourites should retain the same availability and stock checks as search; a tap cannot bypass required choices.

For a Rs. 7,700 cart (Blue Denim/L Rs. 4,500, Black T-shirt/M Rs. 2,000, belt Rs. 1,200), scan/tap products, adjust quantities, tap Pay, choose a recorded method, save and issue the receipt without waiting for sharing, printing or network sync. Hold/park an unpaid basket to serve someone else; resuming revalidates current price, availability and stock. Held sales are not finalized, do not process payment and do not reserve inventory unless a future policy explicitly provides that behavior.

## 7. Inventory management

Keep inventory management simple, but capable.

### Essential features

| Feature | Description |
| --- | --- |
| Stock overview | Total products and available quantities |
| Stock adjustments | Increase or decrease stock |
| Low-stock alerts | Warn when stock is running low |
| Stock history | See all stock changes |
| Stock transfers | Move stock between locations |
| Damaged stock | Record damaged items |
| Returned items | Handle returned products |
| Stock count | Compare physical stock with system stock |
| Purchase records | Record new stock purchases |

### Stock movement example

A clothing shop has 10 Olive shirts in size M:

- Opening stock: 10.
- Sold: 2.
- Returned: 1.
- Damaged: 1.
- Current stock: 8.

Every adjustment should create a stock movement record. Never just overwrite stock quantity without recording why it changed; this makes reports and stock investigations easier.

### Suppliers and purchases

Allow users to add suppliers, record purchases with multiple items, record supplier invoices and purchase costs, record partial payments and track outstanding supplier balances. Initial purchase entry can be simple; advanced supplier management can come later.

## 8. Customers and credit management

Small shops frequently sell to regular customers. Provide a simple customer management system.

### Customer information

- Name and phone number.
- Optional address.
- Previous purchases and total purchases.
- Outstanding balance.

### Credit sales

- Sell now, pay later.
- Record partial payments and track outstanding balances.
- View payment history and record due dates.
- Generate customer statements.

Example: a customer purchases Rs. 12,000 of goods and pays Rs. 5,000. The POS records Rs. 7,000 outstanding. When the customer later pays Rs. 2,000, the outstanding balance becomes Rs. 5,000.

## 9. Receipts and printing

Support:

- Digital and PDF receipts.
- Thermal receipt printing and Bluetooth printer connectivity.
- 58mm and 80mm paper sizes.
- WhatsApp receipt sharing when online.
- Business logo, address and phone number.
- Custom receipt footer.
- Receipt number, date and time, and payment details.

Generate receipts locally so they can be printed without internet.

### Durable receipt and print workflow

On confirmation, finalize the sale and its stock movements, payments **as records**, unique transaction/receipt identity and immutable receipt snapshot in one local transaction; only after commit attempt printing. A retry or duplicate tap must not create a second sale. Show **“Sale completed – Printing failed”** on printer failure, retain the receipt and let the cashier retry or reprint the same receipt from searchable history. Design offline-safe receipt numbering (for example, a device/business namespace plus a locally persisted counter alongside a globally unique immutable sale ID); never rely on a single cloud counter while offline or promise legal invoice numbering without jurisdictional review. Handle app crash before/after commit, repeat submissions, printer disconnects and uncertain print outcomes without implying that a paper copy definitely printed exactly once.

Offer automatic or manual print, digital receipt, OS/PDF printing and sharing including WhatsApp when available; an unavailable network or user-cancelled share cannot block the completed sale. Show existing receipt immediately. Business settings include logo, address/phone, footer, compact/full lines, customer and cashier details, copies, auto print, 58/80 mm width and supported paper cutting. A printer screen should discover, connect, test and remember a default; disconnect and reselect must be clear. Prioritize Android Bluetooth ESC/POS, then USB; network/Wi-Fi is later, and A4 relies on OS/PDF support. Exact device permissions, discovery/background behavior and hardware compatibility require native implementation and real-device testing, not a universal guarantee.

Illustrative receipt (not a real transaction):

```text
SIGNATURE FASHION · Gampola, Sri Lanka · 07X XXX XXXX
Receipt: POS-000125   Date: 02/12/2026   Cashier: Aslam
Classic Denim - Blue/L   1 x 4,500.00       4,500.00
Black T-shirt - M        1 x 2,000.00       2,000.00
Belt                     1 x 1,200.00       1,200.00
Subtotal                                    7,700.00
Discount                                        0.00
TOTAL                                       7,700.00
Recorded method: Cash   Received: 8,000.00   Change: 300.00
THANK YOU! COME AGAIN
```

The number above is illustrative, not a proposed global numbering algorithm. Sinhala and Tamil thermal output must be tested for shaping, fonts and printer support. If unsupported, render text to a legible bitmap as a possible fallback, accounting for speed, memory and accessibility; do not assume every ESC/POS model supports Unicode.

### Optional restaurant kitchen order tickets

A restaurant may enable a separate KOT workflow and route a ticket to a configured kitchen printer: order identifier, table if applicable, time, item quantities, portions, selected modifiers and notes, without forcing this on retail shops. Define when an order is committed, how revisions/cancellations are represented and authorized, and how ticket jobs are retried/reprinted independently of a customer receipt and payment. Duplicate physical tickets can occur after an uncertain printer response; identify reprints or revisions clearly rather than claiming exactly-once physical printing. Ingredient use requires the separate optional recipe module.

```text
KITCHEN ORDER · #0045 · Table 05 · 12:45 PM
1 x Basmati Rice - Full
1 x Chicken Fried Rice - Regular
1 x Extra Egg
PREPARE ORDER
```

This is an illustrative ticket; order lifecycle and routing are future design decisions.

## 10. Dashboard and reports

Don't overwhelm shopkeepers with 30 different charts. The home dashboard should answer four questions:

1. How much did I sell today?
2. How much money did I receive?
3. What products are running low?
4. How is my shop performing?

### Dashboard information

- Today's sales, number of transactions and total sales value.
- Cash received, card and other payments.
- Estimated gross profit.
- Low-stock products and recent transactions.

### Reports

| Report | Information |
| --- | --- |
| Daily sales | Sales by day |
| Weekly sales | Weekly performance |
| Monthly sales | Monthly performance |
| Product sales | Best and worst sellers |
| Profit report | Estimated gross profit |
| Payment report | Cash, card, bank, etc. |
| Stock report | Current inventory |
| Expense report | Business expenses |
| Customer report | Customer purchase history |
| Credit report | Outstanding customer balances |

Allow date filtering and export to PDF or Excel when appropriate.

**Important:** Sales revenue is not profit. Gross profit should account for product cost, discounts, returns and other relevant adjustments. The dashboard must not confuse cash received with profit.

## 11. Offline-first functionality

This is a core product requirement and a differentiator. The POS should continue working normally when the internet goes down.

### What should work without internet?

| Feature | Offline support |
| --- | --- |
| Open application | Yes |
| Google login | Previously authenticated sessions |
| View products | Yes |
| Add/edit products | Yes |
| Barcode scanning | Yes |
| QR scanning | Yes |
| Make sales | Yes |
| Calculate totals | Yes |
| Manage stock | Yes |
| Print receipts | Yes, with compatible printer |
| View sales history | Yes |
| Manage customers | Yes |
| Record expenses | Yes |
| View reports | Yes, from local data |
| Export reports | Yes |
| Cloud backup | Requires internet |
| Cloud synchronization | Requires internet |
| Online payment verification | Requires internet |

### How offline synchronization should work

- **Mobile POS application:** The user works normally, with or without internet.
- **Local database:** The primary working database for products, sales, inventory, customers and settings.
- **Background synchronization:** Runs when connected.
- **Cloud database:** Central account data, backups, subscription information and synchronization.
- **Sync and backup service:** Handles pending changes, retries and conflict resolution.

Example working day:

- 8:00 AM: Internet available; the app synchronizes.
- 9:00 AM: Internet disconnected.
- 9:15 AM: Shopkeeper adds 10 products.
- 10:00 AM: Completes 15 sales.
- 11:00 AM: Adjusts stock.
- 2:00 PM: Internet returns.
- 2:01 PM: The app automatically synchronizes pending changes.

The shopkeeper shouldn't have to manually upload anything.

### Important technical considerations

Offline-first development needs more than local storage:

- Give every record a globally unique ID (UUID).
- Record every important change locally and maintain a synchronization queue.
- Mark records as pending, synchronized or failed.
- Retry failed synchronization automatically.
- Use idempotent synchronization so retries don't create duplicate sales.
- Store timestamps and revision information.
- Handle conflicting changes properly.

If two devices sell the same product offline, synchronization must not blindly overwrite stock with whichever device syncs last. A better approach is to synchronize stock movements and sales transactions, then reconcile inventory.

**Recommendation:** Start with one device per shop and add multi-device synchronization later; multiple offline devices introduce considerably more complexity.

Protect local data with database encryption where practical, secure device storage and a recovery strategy. Offline does not mean data is automatically safe.

### Local storage, cloud sync and Google Drive are distinct

1. **Local working database:** products, variants, inventory, sales, receipts, customers, expenses and settings are available on device offline. A finalized sale is committed locally first.
2. **Future cloud service:** when connected, a durable per-device outbox sends uniquely identified operations with idempotent retries, acknowledgements, visible pending/success/failure and conflict handling; connectivity loss leaves work pending. The service would offer scheduled server-side backups and account recovery, separate from live sync.
3. **Future Google Drive backup/export:** a user-authorized, versioned recovery copy or business export, not a multi-device sync mechanism. Prefer least privilege: the hidden `appDataFolder` is suitable for app-managed backup but is **not a user-browsable selected folder**; user-visible selected-folder/export functionality needs an appropriate separately reviewed scope and consent, such as `drive.file` where applicable. Do not request unrestricted Drive access by default. Define revoked permissions, quota, retention and background scheduling limits per platform.

A user-visible Drive export might use folders such as `Universal POS/My Business/Full Backup`, `Business Exports` and `Backup Information`, with dated versions and optional product, sales and customer exports. File formats, retention, permission scope and whether individual exports are protected must be explicit; exports can expose sensitive records. This example is separate from a hidden app-data backup and is not available today.

Proposed future Drive and cloud backup encryption needs an approved encryption/key management design, recoverability after device loss and a clearly explained lost-key outcome. Google sign-in alone must not be assumed to recover an encryption key. Local demo and manual JSON backups today remain unencrypted; encryption, OAuth scopes and providers must be decided and independently reviewed before implementation. Checksums detect accidental corruption, not malicious modification; authenticated encryption and validation are future requirements.

**Restore flow:** after authenticating the owner on a new device, show available cloud and/or Drive snapshots, business identity, source, backup time/version and actual counts for products, variants, sales, customers and suppliers. Verify schema, integrity, authenticity where supported, compatibility and available storage before a staged restore; preview and confirm replacement, preserve/export the existing local state and explain pending unsynced changes. Compare causal revisions/watermarks when possible, not timestamps alone; when histories are incomparable or either side has pending changes, require explicit resolution rather than labelling one safely newer or overwriting it. Restore atomically or leave the old data recoverable, then reconcile changes after the snapshot watermark without replaying transactions twice. Test device loss, interruption, wrong keys, corruption, permissions and stale backups. Neither one-step on-device checkpoints nor synchronization alone is an independent backup.

### Future business workspace and multiple devices

For example, one Google account may manage Signature Fashion, City Grocery and Mobile World. One Google account may own or join multiple business workspaces; each workspace isolates profile, products, stock, staff, sales, reports, settings, devices and entitlements. A business switcher must never mix a cart, local data, backup, device authorization or pending sync operations across businesses. Data migration between guest and registered businesses requires explicit confirmation and conflict handling. Pricing per business is a recommendation, not an approved plan; offline access to existing data after entitlement expiry remains a requirement.

Start with **one active device per business** for the initial release and design data identities to support later expansion. For later multi-device support, the owner can invite a staff member's own account via time-limited QR/code, approve a device, assign roles, and revoke lost devices or staff access. Show device-specific activity and sales, status/last synchronization, and future branch association. Define offline authorization expiry and revocation behavior honestly: a disconnected device cannot instantly learn of remote revocation. Avoid sharing the owner's Google login.

Every device queues operations with globally unique IDs and business/device ownership, and syncs transactions and stock movements idempotently, not last-write-wins stock balances. If two devices start with 10 units and sell 2 and 3 offline, reconciliation should give 5 after both unique sales are applied. If both oversell, flag and resolve negative inventory explicitly; movement reconciliation alone **does not prevent** overselling. Future alternatives are temporary inconsistency with warnings or bounded per-device stock allocation, which needs allocation, release/reassignment, expiry and recovery rules. Conflict handling, permissions, inventory allocation and real multi-device tests are release gates, not assumed solved by sync.

## 12. Expenses and cash management

### Expenses

Allow users to record electricity bills, water bills, rent, employee salaries, transport, internet bills and other expenses.

Each expense should have a description, category, amount, date, payment method and optional attachment or note.

### Cash register management

A shopkeeper should be able to open and close a cash register:

- **Opening:** Enter opening cash, for example Rs. 10,000.
- **During the day:** Record cash sales, cash refunds, cash expenses, cash additions and withdrawals.
- **Closing:** Show expected cash and allow the shopkeeper to enter the physically counted amount.

Example:

| Description | Amount (Rs.) |
| --- | ---: |
| Opening cash | 10,000 |
| Cash sales | 25,000 |
| Cash expenses | -2,000 |
| Cash refunds | -1,000 |
| **Expected closing cash** | **32,000** |

This helps identify missing or excess cash.

## 13. Staff and employee management

Initially, don't build a complete HR system. Provide the functionality a shop needs:

- Add employees, assign roles and set permissions.
- Record who made each sale, track cash register sessions and view employee sales.
- Restrict discounts, refunds and product deletion.
- Require manager approval for sensitive actions.
- Offer PIN-based staff login for quick switching on the same device.

| Suggested role | Access |
| --- | --- |
| Owner | Everything |
| Manager | Business operations |
| Cashier | Checkout and limited customer operations |
| Stock manager | Inventory and purchases |

## 14. Multiple branches

Do not make this a first-release requirement, but design the underlying system to support it.

Example: a clothing business operates in Gampola, Kandy and Colombo. Each branch could have its own inventory, sales, cash register, employees and expenses. The owner could see consolidated reports across all branches.

Branch-to-branch synchronization requires internet, and branch inventory should remain independently trackable.

## 15. Subscription and monetization

Use a yearly subscription model with a free trial or limited free account. Don't make the free experience useless; let shopkeepers understand the value before asking them to pay.

The following prices are **examples, not final market pricing**.

### Guest — Free

- Demo products and transactions.
- Explore all major screens.
- Try checkout and receipts.
- No real cloud business account.

### Free Account — Starter — Rs. 0

- One registered business.
- Limited products and limited monthly transactions.
- Basic local reports and single-device use.
- No cloud backup.

### Pro – Yearly — Rs. 4,990 / year (recommended)

- Full POS functionality; flexible products and variants.
- Barcode and QR support.
- Unlimited products, subject to fair use.
- Inventory, customer and supplier management.
- Reports and exports.
- Offline sales and inventory.
- Cloud backup and synchronization.
- Receipt customization and staff management.

### Business – Future plan — Rs. 9,990 / year

- Everything in Pro.
- Multiple branches and multi-device synchronization.
- Advanced staff permissions and consolidated business reports.
- Priority support.

### Payment options

Consider a local payment gateway supporting suitable online payment methods in Sri Lanka. Also consider bank transfer with manual verification, payment confirmation and subscription activation, renewal reminders, expiry notifications and a grace period for expired subscriptions.

### What happens when a subscription expires?

Never delete or lock a shopkeeper's historical sales data because their subscription expires. Instead:

- Allow viewing existing records and exporting or retrieving data.
- Restrict premium features and new operations according to the published plan.
- Keep local data intact.
- Explain what is available and what requires renewal.
- Allow a reasonable grace period for synchronization and account recovery.

## 16. Additional features worth considering

These should complement the core POS, not make the initial release complicated.

| Feature | Priority | Purpose |
| --- | --- | --- |
| Product import/export | High | Faster product setup |
| Product image capture | Medium | Easier identification |
| Purchase management | High | Track new stock |
| Returns and refunds | High | Correct sales and inventory |
| Discount management | High | Flexible selling |
| Hold/resume sales | High | Serve multiple customers |
| Low-stock notifications | High | Prevent stockouts |
| Customer credit | Medium | Track outstanding balances |
| Expense management | Medium | Understand business costs |
| Profit reports | High | Measure performance |
| Multiple languages | High | Sri Lankan accessibility |
| Bluetooth printing | High | Physical receipts |
| Multiple branches | Later | Growing businesses |
| Online store integration | Later | Sell beyond the physical shop |
| WhatsApp sharing | Medium | Share receipts and reports |
| Supplier management | Medium | Track purchases and balances |

### Additional practical requirements

Include receipt search and reprint; authorized sale voids and refund/stock correction history; bulk barcode labels and bulk product imports; optional customer-facing display; supported cash-drawer trigger after the locally committed cash sale; low-battery warning where the platform permits; local database crash recovery; device activity history; business data export; and an offline/pending-sync indicator. Every capability has permission, hardware, platform and testing requirements. A drawer or printer failure must not duplicate a sale. Returns in the current demo record values and stock changes only; no money is sent or reversed.

## 17. Application navigation and screen structure

Avoid traditional complicated POS navigation with dozens of menu items. Design for one-handed mobile usage.

Suggested bottom navigation:

- **Home:** Today's sales, quick actions, recent transactions, low-stock alerts.
- **Products:** Product catalogue, add product, categories, stock management.
- **Scan / POS:** Camera scanner, product search, cart, checkout.
- **More:** Sales history, customers, suppliers, purchases, expenses, reports, employees, settings.

Scan / POS should be the most prominent action. A shopkeeper should reach checkout with one tap.

## 18. Technology stack recommendation

Considering mobile-first and offline-first requirements, make this a real mobile application rather than simply wrapping a PHP website inside an app. Use a local database for products, sales, stock, customers and offline transactions, and cloud services for accounts, business data, synchronization, backups and subscription records. Use Google Sign-In for authentication and GitHub for source control and development workflow.

| Layer | Recommended technology |
| --- | --- |
| Mobile UI | React + Capacitor |
| Language | TypeScript |
| State management | React state; larger-scale approach to be decided |
| Local database | IndexedDB demo; secure native database to be selected |
| Backend | To be decided |
| Cloud database | PostgreSQL |
| Authentication | Google OAuth |
| Barcode scanning | Mobile camera scanning library |
| QR generation | To be selected |
| Receipt generation | PDF generation library |
| Printing | Bluetooth ESC/POS support |
| Local security | Secure storage + encrypted database |
| Synchronization | Custom sync engine |

### Why not PHP and MySQL for the entire application?

PHP and MySQL can be used for a backend, but the main POS experience needs reliable local storage, camera access, Bluetooth printing and offline transaction processing. React with Capacitor was selected for the mobile application; native capabilities and offline persistence need dedicated implementations and testing.

The cloud must not be the application's primary working database. The device's local database should remain the source of truth for offline operations; the cloud is for synchronization, account management and backups. A backend has not been selected.

## 19. Database structure – design it properly from the beginning

The interface should be simple, but the underlying database must be flexible.

| Table / Entity | Purpose |
| --- | --- |
| users | User accounts |
| businesses | Registered shops |
| business_settings | Currency, language, preferences |
| business_categories | Business types |
| products | Main product information |
| product_variants | Individual variations |
| product_attributes | Colour, size, storage, etc. |
| product_barcodes | Product and variant codes |
| categories | Product categories |
| inventory | Current stock balances |
| stock_movements | Every stock change |
| sales | Sale records |
| sale_items | Products sold |
| payments | Payment records |
| customers | Customer information |
| customer_payments | Credit repayments |
| suppliers | Supplier information |
| purchases | Purchase records |
| purchase_items | Purchased products |
| expenses | Business expenses |
| employees | Staff accounts |
| cash_registers | Cash register sessions |
| subscriptions | Subscription status |
| sync_queue | Pending synchronization operations |
| business_memberships, devices, invitations | Workspace-scoped roles, registration, authorization and revocation (future) |
| product_attribute_values, variant_availability | Attribute combinations and enabled state, without deleting referenced variants |
| modifier_groups, modifier_options, price_rules, sale_option_snapshots | Configured choices and immutable historical prices |
| recipes, recipe_lines, ingredient_movements | Optional ingredient/BOM data and audited deductions |
| quick_sale_favourites, manual_sale_details | Business-scoped pinned tiles and clearly identified amount-only sales |
| receipts, print_jobs, kitchen_orders | Durable snapshots and separate retryable print/ticket workflows |
| backup_manifests, sync_checkpoints | Snapshot metadata, version and reconciliation watermarks |

Don't create separate tables for clothing products, grocery products, mobile phones and jewellery. Use a common product and variant structure, configurable attributes and optional business-specific modules. For example, an individual serial-number record can track a phone's IMEI, while product variants can represent a shirt's size and colour. This prevents the database from becoming a collection of unrelated systems.

## 20. Development roadmap

Don't attempt to develop every feature simultaneously. Build in stages and make sure offline sales are reliable before adding advanced features.

### Phase 1 – Foundation

- App architecture, welcome screen and guest mode.
- Google authentication and business onboarding.
- Business category configuration.
- Local database and offline-first architecture.
- Basic settings.

### Phase 2 – Product management

- Add, edit and delete products; categories and brands.
- Flexible variants and custom product attributes.
- Stock tracking.
- Barcode and QR generation; camera scanning.
- Product import.

### Phase 3 – POS and sales

- Checkout and cart management.
- Discounts, multiple payment methods and split payments.
- Sales history, returns and refunds.
- Receipt generation.

### Phase 4 – Business management

- Customers, suppliers and purchases.
- Expenses, credit management and cash register.
- Sales and inventory reports.

### Phase 5 – Offline synchronization

- Background synchronization and cloud backups.
- Conflict handling and account recovery.
- Multi-device groundwork.
- Offline subscription validation.

### Phase 6 – Monetization and launch

- Subscription plans and payment gateway.
- Subscription activation and renewal management.
- Feature restrictions, admin dashboard and production testing.

Develop and test synchronization throughout the project rather than leaving all offline functionality until Phase 5. Phase 5 represents hardening and completing it. The existing phases remain in progress; the dependency-ordered [upgrade phase plan](docs/UPGRADE_PHASE_PLAN.md) maps these additions onto phases 1–10 without declaring them complete.

## 21. Things to avoid

It is easy to turn a simple POS into an unnecessarily complicated ERP system. Avoid:

- Complicated dashboards with dozens of charts.
- Too many mandatory product fields or forcing users to configure every setting.
- Separate applications for each business category.
- Requiring internet to complete a sale.
- Making every action require multiple confirmations.
- Complicated employee permission systems.
- Excessive animations or features shopkeepers rarely use.
- Making users understand technical terms like SKU, synchronization and inventory reconciliation.

Instead:

- Use simple language and sensible defaults.
- Provide visual product selection and quick product creation.
- Make common actions accessible within one or two taps.
- Give advanced options only when needed.

## 22. Important things to decide before development

| Decision | Recommendation |
| --- | --- |
| Initial platform | Android first |
| Business model | One universal POS |
| Default currency | LKR |
| Languages | English, Sinhala, Tamil |
| Initial devices | One device per business |
| Database | SQLite + PostgreSQL |
| Authentication | Google + guest demo |
| Subscription | Yearly |
| Product system | Flexible variants and attributes |
| Offline operation | Core functionality entirely local |
| Cloud | Backup and synchronization |
| Initial market | Sri Lankan small and medium shops |

## 23. Make it feel intelligent, not complicated

When someone selects **Clothing & Fashion**, automatically adjust product creation fields, variant configuration, size and colour selection, inventory presentation and relevant product reports.

When someone selects **Mobile Phones & Accessories**, automatically adjust product specifications, IMEI and serial number fields, storage and RAM variations, warranty information and relevant inventory reports.

Both users still share the same checkout engine, sales system, payment handling, customers and reporting foundation. That is the strength of a universal POS.

## 24. Test with real shop scenarios

Before launching, test at least these scenarios:

- A clothing shop adds one shirt with three colours and five sizes.
- A customer buys two different sizes of that shirt.
- A cashier scans a barcode that doesn't exist.
- A grocery shop sells 500g of a product sold by weight.
- A mobile phone shop sells a phone with an individual IMEI.
- A customer pays partly in cash and partly by card.
- The internet disconnects during a working day.
- The shop completes 50 sales offline and reconnects.
- A customer returns an item.
- A shopkeeper accidentally closes the application during checkout.
- The phone restarts before pending data synchronizes.
- The subscription expires while the device is offline.
- The denim matrix totals 12; selling Blue/S, Blue/L and Black/M leaves the exact variants and total 9, and Grey/XL can be disabled without deleting history.
- Rice prices vary by rice/portion; extras, required choices and historical snapshots remain correct after an owner changes configuration.
- Normal, quick-bill and favourite flows all produce correct receipts; a manual sale never invents stock or product profit.
- Printer failure after commit and retry/reprint never duplicate a sale, including after a crash; test Sinhala/Tamil output on representative devices.
- Restore a cloud or Drive snapshot with unsynced local changes without silent overwrites; reject damaged and wrong-key backups.
- Reconcile two offline devices' unique stock movements, flag oversell, and test device revocation and workspace isolation.
- Optional kitchen ticket print/reprint and order revisions do not duplicate the customer sale.

If these scenarios work reliably, the product is much more valuable than a pretty POS interface.

## Final product direction

**One POS for every Sri Lankan shop. Simple enough for a small shop. Powerful enough to grow with a business.**

### Four pillars

1. **Offline first:** Keep selling regardless of internet availability.
2. **Universal product engine:** Adapt to every type of product and business.
3. **Fast and effortless:** Minimal taps, quick checkout and easy management.
4. **Secure cloud backup:** Protect business data and synchronize when connected.

### What to do next

Before writing code, establish:

1. The complete screen structure: every screen, its purpose, navigation and user interactions.
2. The design system: a distinctive, modern mobile interface that doesn't look like an outdated traditional POS.
3. The system specification: database architecture, business configurations, product variants, offline rules and subscription logic.

Design the complete mobile experience first, then develop it screen by screen. The most important screens to get right are onboarding, dashboard, product creation, variant management, barcode scanning, checkout and sales history.
