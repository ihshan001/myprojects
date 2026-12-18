#!/usr/bin/env node
/**
 * Fails the build when a screen writes to the database without a way to report
 * failure. Without this, adding `await saveThing(...)` to a new screen silently
 * reintroduces the stuck-spinner bug that runAction exists to prevent.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const WRITE = /\bawait\s+(save|create|set|void|update|delete|post|record|commit|transfer|receive)\w*\s*\(/;
const HANDLED = /runAction|catch\s*[({]|\.catch\(/;

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.tsx')) out.push(p);
  }
  return out;
}

const offenders = [];
for (const file of walk('app')) {
  const src = readFileSync(file, 'utf8');
  if (!WRITE.test(src)) continue;
  if (HANDLED.test(src)) continue;
  offenders.push(file);
}

if (offenders.length) {
  console.error('Write paths with no failure reporting:');
  for (const f of offenders) console.error('  ' + f);
  console.error('\nWrap the write in runAction (src/lib/runAction.ts) so the busy');
  console.error('state clears and the user is told what went wrong.');
  process.exit(1);
}
console.log('write paths OK — every screen that writes can report failure');
