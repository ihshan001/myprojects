#!/usr/bin/env node
/**
 * Every sentence a visitor reads should come from the database.
 *
 * The brief was explicit: no hardcoded content, the admin must be able to
 * change everything. This finds text nodes in the public templates that are not
 * coming from a setting, a row, or a documented constant.
 *
 * It reports, it does not fix: a heading that is fixed by design (a button
 * label, "Departures") is fine; a paragraph of marketing copy is not.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const files = []
;(function walk(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e)
    if (statSync(p).isDirectory()) walk(p)
    else if (p.endsWith('.php')) files.push(p)
  }
})('site/views/pages')

// Words that are structural, not content.
const UI = new Set(['Departures', 'Gallery', 'FAQs', 'Contact', 'About', 'Home', 'Menu',
  'Save', 'Cancel', 'Close', 'Back', 'Next', 'Search', 'View', 'Book', 'Sign in', 'Email',
  'Password', 'Terms', 'Privacy', 'Day', 'Days', 'Hours', 'Mins', 'From', 'Total'])

const long = []
for (const file of files) {
  const src = readFileSync(file, 'utf8')
  // Text between ?> and <? that is not a tag and not whitespace. A run that
  // starts with an attribute fragment is markup, not copy: the regex cannot see
  // the opening tag because it sits inside the previous PHP block.
  for (const m of src.matchAll(/\?>([^<]{25,})</g)) {
    const text = m[1].replace(/\s+/g, ' ').trim()
    if (text.length < 25) continue
    // Skip anything that is a continuation of an HTML attribute or tag: it
    // starts with a quote, a tag end, or an aria/data name.
    if (/^["'>]/.test(text)) continue
    if (/^(?:alt|href|src|class|style|role|aria-|target|rel|loading|tabindex|data-)/.test(text)) continue
    long.push({ file: relative('.', file), text: text.slice(0, 90) })
  }
}

if (long.length === 0) {
  console.log('copy ok: no long literal text in the public templates')
  process.exit(0)
}
console.log(`${long.length} literal text run(s) of 25+ characters:\n`)
for (const { file, text } of long) console.log(`  ${file}\n    "${text}"`)
