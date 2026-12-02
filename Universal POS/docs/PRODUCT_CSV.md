# Demo product CSV

Open **Products → Import / export** and download the sample template, or export existing products. Import and export work locally; the production web app must first be opened online to cache its shell. Files are unencrypted. Don't use real shop data in this prototype.

The import **only adds products**, with new identifiers. It never updates, merges or replaces an existing product; names must be unique in the file and must not match an existing product (ignoring case). Non-empty barcodes must also be unique across simple products and variations, including existing products. Remove the sample rows from the template before filling it with your own test data. Review the counts and confirm the import. Validation failure or a stale-tab conflict saves nothing. Opening quantities are recorded as new stock movements.

A product CSV is **not a backup**: it does not include sales, old movements, settings, product IDs, icons or colours. Use More → Demo backup for a demo snapshot (also unencrypted). Reimporting a CSV into the same shop will be rejected unless conflicting products are absent.

## Format

UTF-8 comma-separated CSV, with this exact header and column order:

`product_key,type,product_name,category,default_price_lkr,cost_lkr,variation_name,variation_price_lkr,stock,sku,barcode,details_json,status,variation_options_json,variation_status`

Earlier 12-column and 14-column templates are accepted. Missing product/variation status defaults to active; the 12-column format also has no structured options.

- Each simple product has one row and a unique `product_key`; use `simple` for type and leave variation name and price empty. SKU and barcode are optional text for the simple product.
- Each variant product uses `variant` for type and one row per variation, sharing a unique `product_key`. Repeat product name, category, default price, cost and details identically on each row. Each variation needs a distinct name, selling price and stock. SKU and barcode are optional text for each variation.
- For a variant product with no variations, use one row with an empty variation name, price, SKU and barcode, and stock `0`. Do not mix this empty row with variation rows.
- `status` is `active` or `inactive`; inactive products remain in inventory but cannot be sold. Use the same status on every row for a variant product.
- `variation_status` is `active` or `inactive` on a named variation; leave it empty on simple or empty-variation rows. An inactive variation keeps its stock and history but cannot be sold.
- `variation_options_json` is optional and contains up to three name/value objects for a variation. It uses the same JSON structure as `details_json`. Manually renaming a variation clears its structured options.
- Prices are LKR numbers with up to two decimal places and no currency symbols or commas. Selling prices must be positive, costs may be zero; stock is a non-negative whole number. Blank category becomes `General`.
- `details_json` is optional; leave it empty or use `[]`. When present, it is a JSON array of up to 20 unique name/value objects, for example `[{"name":"Brand","value":"Example"}]`. Quote the CSV cell correctly if editing the raw file.
- Keep SKU and barcode columns as **text** in spreadsheet software to avoid losing leading zeroes or precision. CSV has no cell-type metadata; spreadsheet software may change values unless explicitly configured.
- Maximum size: 2 MB, 5,000 rows and 1,000 products. Export follows the same limits. The parser requires the template columns, not arbitrary spreadsheets or Excel files.
- To reduce spreadsheet formula injection, text fields starting with `=`, `+`, `-`, `@`, tab or carriage return (including formula prefixes after whitespace) are rejected on import and export. Rename such values before exporting; they are not silently changed. This is a safety measure, not a guarantee about how every spreadsheet handles files.

Saved reusable variation type lists are not included in product CSV. The exported variations retain their individual structured type/value pairs; use a demo backup to preserve the saved lists.
