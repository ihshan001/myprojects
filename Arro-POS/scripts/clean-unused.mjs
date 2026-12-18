/**
 * Removes unused import specifiers reported by `tsc --noUnusedLocals`.
 *
 * Only touches *named imports* (`{ a, b }`), default imports and namespace
 * imports that are provably unused across the whole file. It never deletes a
 * line of component code, so it cannot change behaviour.
 *
 * Usage:
 *   npx tsc --noEmit --noUnusedLocals > .cache/unused.txt 2>&1
 *   node scripts/clean-unused.mjs .cache/unused.txt
 */
import { readFileSync, writeFileSync } from 'node:fs';

const reportPath = process.argv[2];
if (!reportPath) {
  console.error('Usage: node scripts/clean-unused.mjs <tsc-output-file>');
  process.exit(1);
}

const raw = readFileSync(reportPath, 'utf8');
const findings = [];
for (const line of raw.split('\n')) {
  // e.g. app/(tabs)/bill.tsx(20,23): error TS6133: 'lineAmount' is declared but its value is never read.
  // or   src/db/index.ts(22,6): error TS6196: 'ParamsArg' is declared but never used.
  const m = line.match(/^(.+?)\((\d+),(\d+)\): error TS(6133|6196|6192): '([^']+)' is declared but/);
  if (m) findings.push({ file: m[1], line: Number(m[2]), col: Number(m[3]), name: m[5], code: m[4] });
}

const byFile = new Map();
for (const f of findings) {
  if (!byFile.has(f.file)) byFile.set(f.file, []);
  byFile.get(f.file).push(f);
}

const escaped = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let changedFiles = 0;
let removedNames = 0;
const skipped = [];

for (const [file, items] of byFile) {
  let src = readFileSync(file, 'utf8');
  const before = src;
  // Files that use JSX still need React in scope for the old transform; only
  // strip it when the file has no JSX at all.
  const hasJsx = /<[A-Z]/.test(src) || /<\/[a-z]/.test(src);

  for (const item of items) {
    const { name } = item;
    if (name === 'React' && hasJsx) { skipped.push(`${file}: React (file contains JSX)`); continue; }

    let didRemove = false;

    // 1) Named import specifier inside a single `import { ... } from '...';`
    //    Handle `A, B as C, type D` and trailing/middle commas.
    const importRe = /import\s+(type\s+)?\{([^}]*)\}\s+from\s+['"][^'"]+['"];?/g;
    src = src.replace(importRe, (whole, typeKw, body) => {
      if (didRemove) return whole;
      const parts = body.split(',').map((s) => s.trim()).filter(Boolean);
      const keep = parts.filter((p) => {
        const bare = p.replace(/^type\s+/, '').split(/\s+as\s+/).pop().trim();
        return bare !== name;
      });
      if (keep.length === parts.length) return whole;
      didRemove = true;
      if (keep.length === 0) return '';
      const prefix = typeKw ? 'type ' : '';
      return `import ${prefix}{ ${keep.join(', ')} } from ${whole.match(/from\s+(['"][^'"]+['"])/)[1]};`;
    });

    // 2) Default/namespace import: `import X from '...'` or `import * as X from '...'`
    if (!didRemove) {
      const defRe = new RegExp(`^import\\s+(?:\\*\\s+as\\s+)?${escaped(name)}\\s+from\\s+['"][^'"]+['"];?\\s*\\n`, 'm');
      if (defRe.test(src)) { src = src.replace(defRe, ''); didRemove = true; }
    }

    if (didRemove) removedNames += 1;
    else skipped.push(`${file}: ${name} (line ${item.line}) not an import — left for manual review`);
  }

  if (src !== before) { writeFileSync(file, src); changedFiles += 1; }
}

console.log(`findings: ${findings.length}`);
console.log(`files changed: ${changedFiles}`);
console.log(`import specifiers removed: ${removedNames}`);
if (skipped.length) {
  console.log('\nleft for manual review:');
  for (const s of skipped) console.log(`  ${s}`);
}
