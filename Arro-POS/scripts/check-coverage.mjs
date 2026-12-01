/**
 * Guards the coverage claims in the docs against the reference route list.
 *
 * The README and reference-analysis both quote "22 built / 28 partial / 96 not
 * built, of 146". Those numbers were once wrong because they were typed by
 * hand. This script recomputes them from scripts/coverage-ledger.py and fails
 * if the documented numbers, or the mappable route count, no longer agree.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const ledger = execFileSync('python3', ['scripts/coverage-ledger.py'], { encoding: 'utf8' });
const total = ledger.match(/\*\*Total\*\* \| \*\*(\d+)\*\* \| \*\*(\d+)\*\* \| \*\*(\d+)\*\* \| \*\*(\d+)\*\*/);
if (!total) {
  console.error('Could not parse the coverage ledger total row.');
  process.exit(1);
}
const [, ref, full, partial, none] = total;
console.log(`ledger: ${ref} reference screens — ${full} built, ${partial} partial, ${none} not built`);

if (Number(ref) !== 146) {
  console.error(`Expected 146 reference screens, ledger counted ${ref}.`);
  process.exit(1);
}

const expect = `${full} built / ${partial} partial / ${none} not built`;
const sources = ['README.md', 'docs/reference-analysis.md'];
let failures = 0;
for (const file of sources) {
  const text = readFileSync(file, 'utf8');
  // Accept the phrase anywhere, including inside a markdown table cell.
  if (!text.includes(expect)) {
    console.error(`${file}: does not state the current coverage (expected "${expect}")`);
    failures += 1;
  }
  if (!text.includes(`${full} of them`) && file === 'README.md') {
    console.error(`${file}: does not state how many screens are implemented ("${full} of them")`);
    failures += 1;
  }
}

if (failures > 0) {
  console.error('\nCoverage claims are stale. Update the docs (or the ledger) so they agree.');
  process.exit(1);
}
console.log('coverage claims match the ledger');
