<?php
/**
 * Pricing parity and seat-claim tests.
 *
 * Run: node tools/php-run.cjs site/tests/pricing.php --seed
 *
 * The numbers below are the values the original JavaScript produced. If PHP
 * ever disagrees, this fails — which is the point: a price change must be a
 * deliberate act, not a silent drift.
 */


$failures = 0;
function check(string $label, mixed $actual, mixed $expected): void
{
    global $failures;
    $ok = $actual === $expected;
    if (!$ok) {
        $failures++;
    }
    printf("  %s %s: %s\n", $ok ? 'ok  ' : 'FAIL', $label, $ok ? var_export($actual, true) : 'got ' . var_export($actual, true) . ' expected ' . var_export($expected, true));
}

$packages = App\Data\Packages::all();
$ageGroups = App\Data\Packages::ageGroups();
$tiers = App\Data\Packages::tiers();
$tierByName = array_column($tiers, null, 'name');

echo "Pricing parity with the original JavaScript\n";

// Values computed from src/catalog.js quote() — the reference.
$classic = App\Data\Packages::findBySlug('classic-umrah');
$quote = App\Support\Money::quote(['adults' => 2, 'children' => 1, 'infants' => 0], (int)$classic['price_sar'], 0, $ageGroups);
check('Classic, 2 adults + 1 child, Standard', $quote['total'], 13747);
check('  -> LKR', App\Support\Money::lkr($quote['total']), 1264724);

$hajj = App\Data\Packages::findBySlug('signature-hajj');
$quote = App\Support\Money::quote(['adults' => 1], (int)$hajj['price_sar'], (int)$tierByName['Premium']['extra_sar'], $ageGroups);
check('Signature Hajj, 1 adult, Premium', $quote['total'], 31999);
check('  -> LKR', App\Support\Money::lkr($quote['total']), 2943908);

$family = App\Data\Packages::findBySlug('family-umrah');
$quote = App\Support\Money::quote(['adults' => 2, 'children' => 2, 'infants' => 1], (int)$family['price_sar'], (int)$tierByName['Deluxe']['extra_sar'], $ageGroups);
check('Family Umrah, 2+2+1, Deluxe', $quote['total'], 26996);
check('  -> LKR', App\Support\Money::lkr($quote['total']), 2483632);

// Every displayed price must match priceOf(pkg) * RATE from the old site.
echo "\nDisplayed package prices\n";
$expected = [
    'classic-umrah' => 459908, 'madinah-first' => 505908, 'essential-hajj' => 1839908,
    'family-umrah' => 597908, 'signature-umrah' => 735908, 'comfort-hajj' => 2207908,
    'signature-hajj' => 2759908,
];
foreach ($packages as $package) {
    check($package['name'], App\Support\Money::lkr((int)$package['price_sar']), $expected[$package['slug']] ?? -1);
}

// Children pay 75%, infants 10% — rounded per head, as the old code did.
echo "\nTraveller factors\n";
$quote = App\Support\Money::quote(['adults' => 0, 'children' => 3, 'infants' => 2], 5000, 0, $ageGroups);
$childLine = null;
$infantLine = null;
foreach ($quote['lines'] as $line) {
    if ($line['id'] === 'children') { $childLine = $line; }
    if ($line['id'] === 'infants') { $infantLine = $line; }
}
check('child rate (75% of 5000)', $childLine['rate'] ?? null, 3750);
check('infant rate (10% of 5000)', $infantLine['rate'] ?? null, 500);

// ------------------------------------------------------------- seat claims

echo "\nSeat claims\n";
$date = App\Data\Packages::departures(1)[0];
$dateId = (int)$date['id'];
$startSeats = (int)$date['seats_left'];

check('Alice claims 2 seats', App\Data\Packages::claimSeats($dateId, 2), true);
check('Bob claims 2 more', App\Data\Packages::claimSeats($dateId, 2), true);
$after = App\Data\Packages::date($dateId);
check('seats are decremented', (int)$after['seats_left'], $startSeats - 4);
check('seats are held, not lost', (int)$after['seats_held'], 4);

// The critical one: claiming more than remain must fail, not go negative.
check('Carol cannot claim ' . ($startSeats) . ' seats', App\Data\Packages::claimSeats($dateId, $startSeats), false);
$after = App\Data\Packages::date($dateId);
check('  ...and nothing changed', (int)$after['seats_left'], $startSeats - 4);

// Drain to zero, then confirm the last seat behaves.
App\Data\Packages::claimSeats($dateId, $startSeats - 4);
$after = App\Data\Packages::date($dateId);
check('drained to zero', (int)$after['seats_left'], 0);
check('claim on a sold-out date fails', App\Data\Packages::claimSeats($dateId, 1), false);
check('still zero, never negative', (int)App\Data\Packages::date($dateId)['seats_left'], 0);

// Releasing returns seats without exceeding the total.
App\Data\Packages::releaseSeats($dateId, 4);
$after = App\Data\Packages::date($dateId);
check('released 4 seats back', (int)$after['seats_left'], 4);
check('  ...held count reduced', (int)$after['seats_held'], $startSeats - 4);

echo "\n" . ($failures === 0 ? "PASS — all pricing and seat claims correct\n" : "FAIL — {$failures} problem(s)\n");
exit($failures === 0 ? 0 : 1);
