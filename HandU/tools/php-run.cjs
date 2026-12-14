/**
 * Run real PHP inside the sandbox via php-wasm.
 *
 * The harness that makes the PHP backend testable here. It mirrors the product
 * onto the wasm filesystem and runs a test script against the real bootstrap.
 *
 * Usage:
 *   node tools/php-run.cjs <script.php> [--sqlite] [--seed] [--base=/demo]
 *
 * The script file is a plain PHP body; it must NOT require the bootstrap.
 * The MySQL->SQLite translation comes from the product (SqlDialect.php), so the
 * demo, the tests and production agree on the schema.
 */
const path = require('node:path')
const fs = require('node:fs')

const ROOT = path.resolve(__dirname, '..', 'site')
const { PhpNode } = require(path.join(__dirname, '..', 'node_modules', 'php-wasm', 'PhpNode'))
const sqlite = require(path.join(__dirname, '..', 'node_modules', 'php-wasm-sqlite'))
const zlib = require(path.join(__dirname, '..', 'node_modules', 'php-wasm-zlib'))
const gd = require(path.join(__dirname, '..', 'node_modules', 'php-wasm-gd'))

const args = process.argv.slice(2)
const script = args.find(a => !a.startsWith('--'))
const useSqlite = args.includes('--sqlite') || args.includes('--seed')
const seed = args.includes('--seed')
const baseArg = args.find(a => a.startsWith('--base='))
const base = baseArg ? baseArg.slice('--base='.length) : ''

if (!script) {
  console.error('usage: node tools/php-run.cjs <script.php> [--sqlite] [--seed] [--base=/demo]')
  process.exit(2)
}

;(async () => {
  const php = new PhpNode({ version: '8.4', sharedLibs: [sqlite, zlib, gd] })
  await php.isReady

  let failed = false
  // A test suite that prints FAIL has failed, even though PHP itself is happy.
  // Without this the exit code was 0 for failing suites, so `test-all.sh` — which
  // trusts the exit code — reported "All suites passed" over a red run.
  let saidFail = false
  php.addEventListener('output', e => {
    const text = e.detail.join('')
    // Deliberately narrow: a suite reports failure with a line starting FAIL or
    // a summary line "FAIL — n problem(s)". Matching a bare word anywhere made
    // the phrase "no FAILures" count as a failure.
    if (/^\s*FAIL\b/m.test(text)) {
      saidFail = true
    }
    process.stdout.write(text)
  })
  php.addEventListener('error', e => {
    process.stderr.write('PHP: ' + e.detail.join('') + '\n')
    failed = true
  })

  await php.mkdir('/site').catch(() => {})
  await php.mkdir('/storage').catch(() => {})

  const files = []
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name === 'storage' || entry.name === 'node_modules') continue
        walk(full)
      } else {
        files.push(full)
      }
    }
  }
  walk(ROOT)

  const made = new Set(['/site', '/storage'])
  for (const file of files) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/')
    const dir = path.posix.dirname('/site/' + rel)
    if (dir !== '/' && !made.has(dir)) {
      let acc = ''
      for (const part of dir.split('/').filter(Boolean)) {
        acc += '/' + part
        if (!made.has(acc)) {
          await php.mkdir(acc).catch(() => {})
          made.add(acc)
        }
      }
    }
    await php.writeFile('/site/' + rel, fs.readFileSync(file))
  }

  await php.writeFile('/site/config.local.php', `<?php
return [
  'driver' => '${useSqlite ? 'sqlite' : 'mysql'}',
  'sqlite' => ['path' => '/storage/demo.sqlite'],
  'debug'  => true,
  'base_path' => '${base}',
];
`)

  const testSource = fs.readFileSync(path.resolve(script), 'utf8').replace(/^<\?php\s*/, '')

  // Seed in PHP so the product's own SqlDialect rules apply.
  const seedCode = seed
    ? `
$db = db();
$schema = App\\Support\\SqlDialect::toSqlite(file_get_contents('/site/database/schema.sql'));
$db->exec($schema);
$seedSql = App\\Support\\SqlDialect::toSqlite(file_get_contents('/site/database/seed.sql'));
$seedSql = str_replace('NOW()', "'" . date('Y-m-d H:i:s') . "'", $seedSql);
$db->exec($seedSql);
// The schema arrives after bootstrap has already looked, so bring the database
// up to date now. On a real host this is simply the next page request.
App\\Support\\Migrations::run();
`
    : ''

  await php.writeFile('/run.php', `<?php
require '/site/app/bootstrap.php';
${seedCode}
${testSource}
`)

  await php.run(`<?php require '/run.php';`)

  await new Promise(r => setTimeout(r, 400))
  process.exit(failed || saidFail ? 1 : 0)
})().catch(err => {
  console.error('harness:', err?.message || err)
  process.exit(1)
})
