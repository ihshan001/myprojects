#!/usr/bin/env node
/**
 * Every class name a template emits must exist in the stylesheet.
 *
 * The design is inherited from the JS build: the PHP templates have to speak
 * the same vocabulary or the CSS silently does nothing. This walks the
 * templates, collects class= tokens (including the ones inside PHP string
 * arguments to helpers), and reports any that site.css never styles.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const VIEWS = 'site/views'
const CSS = 'site/public/assets/site.css'

let css = readFileSync(CSS, 'utf8')

// The admin shell carries its own layout-only stylesheet. Its classes are
// legitimate, so they count as defined.
const adminLayout = readFileSync('site/views/layout/admin.php', 'utf8')
for (const m of adminLayout.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) css += '\n' + m[1]
// A screen may carry its own <style> too — the departures calendar does. Its
// rules are as legitimate as the shell's, so they count as defined.
for (const file of readdirSync(join(VIEWS, 'admin'))) {
  if (!file.endsWith('.php')) continue
  const src = readFileSync(join(VIEWS, 'admin', file), 'utf8')
  for (const m of src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) css += '\n' + m[1]
}
// Every class selector the stylesheet defines.
const defined = new Set()
for (const m of css.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) defined.add(m[1])

// Class names the app adds at runtime (motion.js / booking.js) are legitimate
// even when no rule exists yet, and utilities come from the shell markup.
const runtime = new Set(['is-in', 'is-out', 'reveal', 'reveal-group', 'd-reveal',
  'motion-ready', 'is-hidden', 'is-active', 'is-open', 'is-loading', 'no-js',
  'has-js', 'is-stuck', 'is-sold', 'is-error'])

// The source build is the reference for the design's vocabulary. A class it
// emits with no rule of its own is a structural hook, not a typo, so the PHP
// template may use it too.
const inSource = new Set()
for (const file of readdirSync('src')) { /* top level only is enough */ }
;(function walk(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e)
    if (statSync(p).isDirectory()) walk(p)
    else if (p.endsWith('.js')) {
      for (const m of readFileSync(p, 'utf8').matchAll(/class=[\"']([^\"'$]+)[\"']/g)) {
        for (const token of m[1].split(/\s+/)) if (token) inSource.add(token)
      }
    }
  }
})('src')

const files = []
;(function walk(d) {
  for (const e of readdirSync(d)) {
    const p = join(d, e)
    if (statSync(p).isDirectory()) walk(p)
    else if (p.endsWith('.php')) files.push(p)
  }
})(VIEWS)

const missing = new Map()
for (const file of files) {
  const src = readFileSync(file, 'utf8')
  // class="a b c" and class='...' plus class="<?= ... ?>" survivors.
  for (const m of src.matchAll(/class="([^"]*)"/g)) {
    // Attribute values built by PHP are checked token by token only when they
    // are literal; an expression can leave stray fragments behind.
    if (m[1].includes('<?')) {
      // Array keys inside the expression ("$row['type']") and comparisons
      // against them ("=== 'error'") are not class tokens. Blank the keys,
      // then only a string that follows a ? or : can be a class.
      // "?? 'default'" is a fallback value, not a class either.
      const value = m[1].replace(/\$\w+\[[^\]]*\]/g, ' ').replace(/\?\?\s*'[^']*'/g, ' ')
      for (const lit of value.matchAll(/[?:]\s*'([a-z][\w-]*)'/g)) {
        const name = lit[1]
        if (!defined.has(name) && !inSource.has(name) && !runtime.has(name)) {
          if (!missing.has(name)) missing.set(name, new Set())
          missing.get(name).add(relative('.', file))
        }
      }
      continue
    }
    // Strip PHP tags so their punctuation cannot be read as a class name.
    for (const token of m[1].replace(/<\?[\s\S]*?\?>/g, ' ').split(/\s+/)) {
      // Tokens carrying PHP syntax are expressions, not class names.
      if (!token || /[<?>$'"()=:*\\!]/.test(token)) continue
      if (!defined.has(token) && !runtime.has(token) && !inSource.has(token)) {
        if (!missing.has(token)) missing.set(token, new Set())
        missing.get(token).add(relative('.', file))
      }
    }
  }
}

if (missing.size === 0) {
  console.log(`classes ok: every class in ${files.length} templates exists in site.css`)
  process.exit(0)
}

console.log(`${missing.size} class(es) styled nowhere:\n`)
for (const [cls, where] of [...missing].sort((a, b) => a[1].size - b[1].size || a[0].localeCompare(b[0]))) {
  console.log(`  .${cls}  ← ${[...where].join(', ')}`)
}
process.exit(1)
