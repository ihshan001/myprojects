#!/bin/bash
# Every test that has to pass before a commit.
set -o pipefail
fail=0
run() {
  local name="$1"; shift
  printf '\n\033[1m%s\033[0m\n' "$name"
  # Run once and keep the output. Running it twice — once to show, once for the
  # exit code — meant every suite executed against state the first run had
  # already changed, so a failure could show and then disappear.
  local out status
  out=$("$@" 2>&1)
  status=$?
  printf '%s\n' "$out" | grep -aE "PASS|FAIL|error|Error|SUITE" | head -20
  if [ $status -ne 0 ]; then fail=1; printf '  \033[31mSUITE FAILED\033[0m\n'; fi
}

run "PHP · pricing and seat claims" node tools/php-run.cjs site/tests/pricing.php --seed
run "PHP · booking flow"            node tools/php-run.cjs site/tests/booking.php --seed
run "PHP · public routes"           node tools/php-run.cjs site/tests/routes.php --seed
run "PHP · admin"                   node tools/php-run.cjs site/tests/admin.php --seed
run "PHP · photos become WebP"       node tools/php-run.cjs site/tests/photo.php --seed
run "PHP · alerts reach the office"  node tools/php-run.cjs site/tests/alerts.php --seed
run "PHP · desk bookings & holds"    node tools/php-run.cjs site/tests/desk.php --seed
run "PHP · a manager can run it"     node tools/php-run.cjs site/tests/office.php --seed
run "PHP · clean install"           node tools/php-run.cjs site/tests/install.php --sqlite

printf '\n\033[1mPHP · view guards\033[0m\n'
# Each guard says what it found; a bare `|| fail=1` swallowed which one was red.
guard() {
  local name="$1"; shift
  if ! "$@"; then
    fail=1
    printf '  \033[31m%s FAILED\033[0m\n' "$name"
  fi
}
guard classcheck node tools/classcheck.mjs
guard keycheck   node tools/keycheck.mjs
guard copycheck  node tools/copycheck.mjs

printf '\n\033[1mJS · design tokens\033[0m\n'
guard tokencheck bash -c 'node preview/tokencheck.mjs 2>&1 | tail -2'

printf '\n\033[1mJS · app tests\033[0m\n'
guard 'app tests' bash -c 'npm test 2>&1 | tail -3'

if [ $fail -eq 0 ]; then printf '\n\033[32mAll suites passed\033[0m\n'; else printf '\n\033[31mSomething failed\033[0m\n'; fi
exit $fail
