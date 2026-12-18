#!/usr/bin/env node
/**
 * check-reachable.mjs — a screen that nothing navigates to is not "built".
 *
 * The coverage ledger once claimed ./sale/[id].tsx was fully implemented, and it
 * was: returns and voids worked. But nothing in the app linked to it, so no
 * cashier could ever reach it. A screen with no entrance is dead code, and the
 * coverage number was a lie.
 *
 * This fails when a route exists on disk but no navigation target points at it,
 * unless the route is a tab (reachable from the tab bar) or is listed in
 * INTENTIONAL below with a reason.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Routes with no in-app entrance that are reachable another way. */
const INTENTIONAL = new Map([
  ['/more', 'tab bar'],
  ['/', 'tab bar'],
  ['/bill', 'tab bar'],
  ['/products', 'tab bar'],
  ['/customers', 'tab bar'],
  ['/onboarding', 'first launch only (see CLAUDE/README boot flow)'],
]);

function collectRoutes(dir, prefix = '') {
  const out = new Map();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const seg = entry.name.startsWith('(') && entry.name.endsWith(')') ? '' : `/${entry.name}`;
      for (const [k, v] of collectRoutes(full, `${prefix}${seg}`)) out.set(k, v);
      continue;
    }
    if (!/\.tsx?$/.test(entry.name) || entry.name.startsWith('_')) continue;
    const base = entry.name.replace(/\.tsx?$/, '');
    out.set(base === 'index' ? prefix || '/' : `${prefix}/${base}`, path.relative(root, full));
  }
  return out;
}

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.tsx?$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

const routes = collectRoutes(path.join(root, 'app'));

// Every string literal that looks like a route, from any navigation syntax.
const NAV = /(?:router\.(?:push|replace|navigate)\(\s*|href\s*[=:]\s*\{?\s*|initialRouteName\s*:\s*|redirect\(\s*)['"`](\/[^'"`]*)['"`]/g;
const targets = new Set();
for (const file of [...walk(path.join(root, 'app')), ...walk(path.join(root, 'src'))]) {
  for (const m of fs.readFileSync(file, 'utf8').matchAll(NAV)) {
    targets.add(m[1].replace(/\$\{[^}]+\}/g, 'X'));
  }
}

const norm = (t) => (t.split('?')[0].replace(/\([^)]*\)/g, '').replace(/\/+/g, '/').replace(/\/$/, '') || '/');
const reach = new Set([...targets].map(norm));

function isReachable(route) {
  if (reach.has(route)) return true;
  if (route.includes('[')) {
    const prefix = route.slice(0, route.indexOf('[')).replace(/\/$/, '');
    const re = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^/]+$`);
    for (const t of reach) if (re.test(t)) return true;
  }
  return false;
}

const orphans = [];
for (const [route, file] of routes) {
  if (!route.includes('[') && INTENTIONAL.has(route)) continue;
  if (route.includes('[') && INTENTIONAL.has(route)) continue;
  if (!isReachable(route)) orphans.push(`${route}  (${file})`);
}

if (orphans.length) {
  console.error(`\n✖ ${orphans.length} screen(s) cannot be reached from anywhere in the app:`);
  for (const o of orphans) console.error(`   · ${o}`);
  console.error('\nLink them from a menu or screen, or add them to INTENTIONAL in');
  console.error('scripts/check-reachable.mjs with the reason they have no entrance.');
  process.exit(1);
}

console.log(`routes reachable — every one of ${routes.size} screens has an entrance`);
