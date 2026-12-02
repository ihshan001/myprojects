# Demo codes, camera and labels

## Codes

Add a barcode to a simple product or each variation. **Generate internal code** fills a random `UP-…` code in the form; save the product or variation to assign it. These are private, locally generated identifiers, **not GS1-registered EAN/UPC codes**, and cannot be relied on to be recognized outside the shop. Duplicate codes are rejected when saved. A guest demo is local and unencrypted, so use test data only.

From Sell, enter a saved code or use a keyboard-wedge scanner configured to send Enter. The lookup matches exactly, preserves leading zeroes, checks stock and refuses ambiguous legacy duplicates. Unknown codes do not identify or price a product automatically; the user may choose to create a new product and fill in its details.

## Web camera demo

On Sell → **Scan with camera**, the web demo requests access and attempts to decode locally with ZXing. Camera access normally needs HTTPS (or localhost), browser permission and an embedding environment that permits the camera. The camera stops when the panel closes. When the code matches an item it is added to the basket subject to stock checks; unknown codes can be used to start a product entry. A synthetic Chromium webcam test runs offline, but **physical cameras, scan performance, permission prompts in real preview embeddings, native Android and iOS are unverified**. Camera access is intentionally disabled in the native scaffold; use manual entry there.

## Labels

In Manage product → Labels, choose a variation if needed and a Code 128 barcode or QR code, then preview and use the browser's Print label button. Both encode the exact same saved code; Code 128 requires printable ASCII, and QR can encode other text. Codes must be unique within the demo workspace. Print settings, sizing, long-code legibility and scanner compatibility vary; inspect and test labels before use. The browser print flow is a prototype, not a tested thermal-printer or native printing integration.

## Variation combinations

Manage a variant product → Stock → Build variation combinations. Enter up to three types and comma-separated values, review up to 50 combinations, and add them as named variants. Every variant starts with the product's default price and zero stock, so adjust stock and set individual codes/prices afterward. The builder saves each generated variant’s structured type/value pairs as well as its descriptive name. Renaming a variant manually clears those pairs; editing an existing axis across variants is not yet supported.
