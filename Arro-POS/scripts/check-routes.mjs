#!/usr/bin/env node
/**
 * check-routes.mjs — every in-app navigation target must resolve to a real
 * expo-router file. A typo in `router.push('/day-bok')` is invisible to
 * TypeScript (typed routes are off) and only shows as a blank screen on a
 * customer's phone, so it is checked here instead.
 *
 * Usage: node scripts/check-routes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const appDir = path.join(root, 'app');

/** Walk app/ and turn file paths into route patterns, keeping dynamic params. */
function collectRoutes(dir, prefix = '') {
  const routes = new Map(); // pattern → file
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // Route groups like (tabs) do not appear in the URL.
      const segment = entry.name.startsWith('(') && entry.name.endsWith(')') ? '' : `/${entry.name}`;
      for (const [k, v] of collectRoutes(full, `${prefix}${segment}`)) routes.set(k, v);
      continue;
    }
    if (!/\.tsx?$/.test(entry.name) || entry.name.startsWith('_')) continue;
    const base = entry.name.replace(/\.tsx?$/, '');
    const route = base === 'index' ? prefix || '/' : `${prefix}/${base}`;
    routes.set(route, path.relative(root, full));
  }
  return routes;
}

const routes = collectRoutes(appDir);

/** Match a concrete navigation string ("/receipt/abc?fresh=1") to a pattern. */
function matches(target) {
  // expo-router accepts explicit route groups, so '/(tabs)/bill' means '/bill'.
  const cleaned = (target.split('?')[0] || '/')
    .replace(/[(][^)]*[)]/g, '')
    .replace(/[/]{2,}/g, '/');
  const clean = cleaned.replace(/[/]+$/, '') || '/';
  if (routes.has(clean)) return clean;
  // Dynamic patterns: '/receipt/[id]' matches '/receipt/anything'.
  for (const pattern of routes.keys()) {
    if (!pattern.includes('[')) continue;
    const prefix = pattern.slice(0, pattern.indexOf('[')).replace(/[/]+$/, '');
    const re = new RegExp('^' + prefix + '/[^/]+$');
    if (re.test(clean)) return pattern;
  }
  return null;
}

const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const full = path.join(d, e.name);
    if (e.isDirectory()) walk(full);
    else if (/\.tsx?$/.test(e.name)) files.push(full);
  }
};
walk(appDir);
walk(path.join(root, 'src'));

const problems = [];
let checked = 0;
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const rel = path.relative(root, file);
  // router.push('/x') / router.replace("/x") / router.navigate(`/x/${id}`)
  for (const m of src.matchAll(/router\.(?:push|replace|navigate)\(\s*(['"`])([^'"`]+)\1/g)) {
    let target = m[2];
    if (!target.startsWith('/')) continue;
    target = target.replace(/\$\{[^}]+\}/g, 'X'); // template params
    checked += 1;
    if (!matches(target)) problems.push(`${rel}: ${target}`);
  }
  // <Link href="/x">
  for (const m of src.matchAll(/href=\{?\s*(['"`])(\/[^'"`]+)\1/g)) {
    let target = m[2].replace(/\$\{[^}]+\}/g, 'X');
    checked += 1;
    if (!matches(target)) problems.push(`${rel}: ${target}`);
  }
}

if (problems.length) {
  console.error(`\n✖ ${problems.length} navigation target(s) do not resolve:`);
  for (const p of problems) console.error(`   · ${p}`);
  console.error('\nRoutes that do exist:');
  for (const r of [...routes.keys()].sort()) console.error(`   ${r}`);
  process.exit(1);
}

console.log(`✔ routes OK — ${routes.size} routes, ${checked} navigation targets checked.`);
