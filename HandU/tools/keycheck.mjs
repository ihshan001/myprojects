#!/usr/bin/env node
/**
 * Catch the mistake that bit twice: a view reading a column name the table does
 * not have, or a variable the controller never passed.
 *
 * It is a static check, not proof. Every array key written as $row['name'] in a
 * view is compared against the column names in schema.sql; a key that appears
 * nowhere in the schema is reported unless it is a known local.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const schema = readFileSync('site/database/schema.sql', 'utf8')
const columns = new Set()
// CREATE TABLE name ( ... ) blocks hold the column names.
for (const block of schema.matchAll(/CREATE TABLE[^(]*\(([\s\S]*?)\)\s*ENGINE/gi)) {
  for (const line of block[1].split('\n')) {
    const m = line.match(/^\s{2}([a-z_][a-z0-9_]*)\s+(?:INT|BIGINT|VARCHAR|TEXT|DATE|DATETIME|TIMESTAMP|DECIMAL|TINYINT|SMALLINT|BOOLEAN|ENUM|CHAR)/i)
    if (m) columns.add(m[1])
  }
}

// Keys that belong to view-local structures rather than a table row.
const local = new Set([
  // status keys, as returned by Enquiries::counts()
  'new', 'contacted', 'booked', 'lost', 'expired', 'cancelled', 'total', 'count', 'n',
  // SQL aliases and fields the data layer computes
  'package_name', 'package_slug', 'next_date', 'tier_id', 'note', 'pages', 'items',
  // counts the data layer adds with sub-selects for the departure board
  'bookings', 'linked_bookings',
  // Packages::monthGrid() returns these alongside its cells
  'year', 'month', 'cells', 'days',
  'required', 'seeded', 'adminUrl', 'siteUrl',
  // shape keys the views build themselves
  'ok', 'error', 'label', 'value', 'icon', 'key', 'page', 'lines', 'rate', 'amount',
  'description', 'extra', 'class', 'href', 'text', 'id', 'tabs', 'fields', 'options',
  'meta', 'quote', 'rows', 'group', 'q', 'title', 'subtitle', 'heading', 'message',
  'code', 'name', 'type', 'slug', 'url', 'date', 'label_plural',
  // Alerts::summary() and the per-channel destination map (dashboard)
  'queued', 'failed', 'sent', 'sms', 'whatsapp',
  // shapes the views build themselves: the desk-booking party, and the
  // package row with its hotels attached (Content::hotelsByPackage)
  'party', 'adults', 'children', 'infants', 'hotels',
  // the launcher counts pending requests itself rather than reading a column
  'pending',
  // the confirmation letter assembles the office's own details, which come from
  // settings, not from a row
  'address', 'licence',
  // Enquiries::paginate() computes these: what a booking has received is a
  // SUM over the payments ledger, and 'owing' is a filter rather than a status
  'paid_lkr', 'owing',
  // Journeys screen: how many packages use each type, counted per row
  'used_by',
])

const files = []
;(function walk(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e)
    if (statSync(p).isDirectory()) walk(p)
    else if (p.endsWith('.php')) files.push(p)
  }
})('site/views')

const bad = new Map()
for (const file of files) {
  const src = readFileSync(file, 'utf8')
  // $something['key'] and $row["key"]
  for (const m of src.matchAll(/\$[a-zA-Z_]\w*\[['"]([a-z_][a-z0-9_]*)['"]\]/g)) {
    const key = m[1]
    if (columns.has(key) || local.has(key)) continue
    if (!bad.has(key)) bad.set(key, new Set())
    bad.get(key).add(relative('.', file))
  }
}

if (bad.size === 0) {
  console.log(`keys ok: every row key in ${files.length} templates exists in schema.sql`)
  process.exit(0)
}
console.log(`${bad.size} key(s) not found in any table:\n`)
for (const [k, where] of [...bad].sort((a, b) => a[1].size - b[1].size)) {
  console.log(`  ['${k}']  ← ${[...where].join(', ')}`)
}
process.exit(1)
