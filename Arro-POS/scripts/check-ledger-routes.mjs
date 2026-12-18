/**
 * Ledger destinations must exist.
 *
 * Every row in the ledger that claims to be built or partial names the route
 * that does the job. If that route is not a real screen, the ledger is lying
 * about the app - which is exactly the failure this project spent a round
 * fixing. This script reads the notes, extracts the leading route, and checks
 * it against the filesystem so drift is caught by the gate rather than by a
 * person reading carefully.
 *
 * Rows whose note is prose rather than a route are listed separately and are
 * not failures; they are called out so they can be worded as a route later.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const LEDGER = join(ROOT, 'scripts/coverage-ledger.py');
const APP = join(ROOT, 'app');

function screens(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      screens(path, out);
    } else if (name.endsWith('.tsx')) {
      const rel = relative(APP, path).replace(/\.tsx$/, '').replaceAll('\\', '/');
      // Files starting with _ or + are routing plumbing, not screens.
      if (!/^(_|\+)/.test(rel.split('/').pop() ?? '')) out.push(rel);
    }
  }
  return out;
}

const routes = new Set(screens(APP));

// Matches:  './x.tsx': ('Area', 'full', '/route ...'),
const ROW = /^\s*'(\.\/[^']+)':\s*\('[^']+',\s*'(full|partial|none)',\s*'([^']*)'\)/gm;

const text = readFileSync(LEDGER, 'utf8');
const rows = [...text.matchAll(ROW)].map((m) => ({ path: m[1], status: m[2], note: m[3] }));

const missing = [];
const prose = [];

for (const row of rows) {
  if (row.status === 'none') continue;
  const m = /^\/([A-Za-z0-9[\]()/_-]*)/.exec(row.note);
  if (!m) {
    prose.push(row);
    continue;
  }
  // '/' is the root, which expo-router serves from (tabs)/index.tsx.
  const claimed = m[1] === '' ? '(tabs)/index' : m[1].replace(/\/$/, '');
  // A dynamic segment such as [id] can be pushed with any value, including
  // 'new' or 'today', so only the file on disk has to exist.
  const exists = routes.has(claimed) ||
    // '/a/[id]' style: check the shape exists even if the claim spells the
    // parameter differently.
    [...routes].some((r) => {
      const a = r.split('/');
      const b = claimed.split('/');
      return a.length === b.length && a.every((seg, i) => seg === b[i] || (seg.startsWith('[') && b[i].length > 0));
    });
  if (!exists) missing.push({ ...row, claimed });
}

console.log(`ledger destinations: ${rows.length} rows, ${rows.filter((r) => r.status !== 'none').length} claim coverage`);

if (prose.length) {
  console.log(`\n${prose.length} note(s) worded as prose rather than a route (not a failure):`);
  for (const p of prose) console.log(`   · ${p.path.replace('./', '')}`);
}

if (missing.length) {
  console.error(`\n✖ ${missing.length} claimed route(s) do not exist:`);
  for (const m of missing) console.error(`   · ${m.path.replace('./', '')} claims /${m.claimed}`);
  console.error('\nEither build the screen, or change the note to name what really does the job.');
  process.exit(1);
}

console.log('✔ every claimed destination is a real screen');
