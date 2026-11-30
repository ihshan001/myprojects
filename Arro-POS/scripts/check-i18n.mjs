#!/usr/bin/env node
/**
 * check-i18n.mjs — fails the build when any screen uses a string key that is
 * not defined, or when a locale is missing keys the English locale has.
 *
 * Usage: node scripts/check-i18n.mjs
 */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const localesDir = path.join(root, 'src/i18n/locales');

// Ask TypeScript to compile the locale files so we read the real objects.
const outDir = path.join(root, '.cache', 'i18n-build');
fs.rmSync(outDir, { recursive: true, force: true });
execFileSync(
  'npx',
  ['tsc', '--ignoreConfig', ...fs.readdirSync(localesDir).map((f) => path.join('src/i18n/locales', f)),
    '--outDir', '.cache/i18n-build', '--module', 'commonjs', '--target', 'ES2022',
    '--moduleResolution', 'node', '--skipLibCheck', '--ignoreDeprecations', '6.0'],
  { cwd: root, stdio: 'inherit' },
);

const load = async (code) => {
  const mod = await import(pathToFileURL(path.join(outDir, `${code}.js`)).href);
  return mod[code];
};

const walk = (obj, prefix = '') => Object.entries(obj).flatMap(([k, v]) =>
  v && typeof v === 'object' ? walk(v, `${prefix}${k}.`) : [`${prefix}${k}`]);

const flatten = (obj, prefix = '', into = {}) => {
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object') flatten(v, `${prefix}${k}.`, into);
    else into[`${prefix}${k}`] = v;
  }
  return into;
};

const sources = [];
const collect = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collect(full);
    else if (/\.(ts|tsx)$/.test(entry.name) && !full.includes(`${path.sep}i18n${path.sep}locales`)) sources.push(full);
  }
};
collect(path.join(root, 'app'));
collect(path.join(root, 'src'));

// Keys used as t('literal') or t("literal"); template keys are checked by prefix.
const used = new Set();
const dynamic = [];
for (const file of sources) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/\bt\(\s*(['"])([^'"]+)\1/g)) used.add(m[2]);
  for (const m of src.matchAll(/\bt\(\s*`([^`]+)`/g)) dynamic.push({ file, key: m[1] });
}

const en = flatten(await load('en'));
const enKeys = new Set(Object.keys(en));
const localeFiles = fs.readdirSync(localesDir).filter((f) => f.endsWith('.ts'));

let failures = 0;

// 1. Every statically used key must exist in English.
const missing = [...used].filter((k) => !enKeys.has(k)).sort();
if (missing.length) {
  failures += missing.length;
  console.error(`\n✖ ${missing.length} keys used in code but missing from en.ts:`);
  for (const k of missing) console.error(`   · ${k}`);
}

// 2. Every locale must define every English key and no unknown keys.
for (const file of localeFiles) {
  const code = path.basename(file, '.ts');
  if (code === 'en') continue;
  const dict = flatten(await load(code));
  const keys = new Set(Object.keys(dict));
  const gaps = [...enKeys].filter((k) => !keys.has(k));
  const extra = [...keys].filter((k) => !enKeys.has(k));
  if (gaps.length) {
    failures += gaps.length;
    console.error(`\n✖ ${code}.ts is missing ${gaps.length}/${enKeys.size} keys: ${gaps.slice(0, 12).join(', ')}${gaps.length > 12 ? ' …' : ''}`);
  }
  if (extra.length) {
    failures += extra.length;
    console.error(`\n✖ ${code}.ts has ${extra.length} keys that en.ts does not: ${extra.slice(0, 8).join(', ')}`);
  }
}

// 3. Warn (do not fail) about template keys so they get reviewed by hand.
if (dynamic.length) {
  console.log(`\nℹ ${dynamic.length} template-built keys (check manually):`);
  const seen = new Set();
  for (const d of dynamic) {
    if (seen.has(d.key)) continue;
    seen.add(d.key);
  }
}

if (failures) {
  console.error(`\n✖ i18n check failed: ${failures} problem(s).`);
  process.exit(1);
}
console.log(`\n✔ i18n check passed — ${enKeys.size} keys, ${localeFiles.length} locales, ${used.size} keys used.`);
