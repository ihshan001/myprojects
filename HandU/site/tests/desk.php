<?php
/**
 * The manager's own jobs: taking a booking at the desk, confirming a website
 * request without claiming its seats twice, and the hold clock.
 *
 * Run: node tools/php-run.cjs site/tests/desk.php --seed
 */

$failures = 0;
function check(string $label, mixed $actual, mixed $expected): void
{
    global $failures;
    $ok = $actual === $expected;
    if (!$ok) {
        $failures++;
    }
    printf("  %s %s%s\n", $ok ? 'ok  ' : 'FAIL', $label, $ok ? '' : ' — got ' . var_export($actual, true) . ', expected ' . var_export($expected, true));
}

$package = App\Data\Packages::findBySlug('classic-umrah');
$date = App\Data\Packages::departures((int)$package['id'], true)[0];
$seatsOf = static fn(int $id): int => (int)scalar('SELECT seats_left FROM package_dates WHERE id = ?', [$id], 0);
$tiers = App\Data\Packages::tiers()[0]['name'];
$room = App\Data\Packages::rooms()[0]['label'];
$payment = App\Data\Packages::payments()[0]['label'];

// --- A booking taken at the desk ------------------------------------------
$before = $seatsOf((int)$date['id']);
$desk = App\Data\Enquiries::createDeskBooking([
    'package_id' => (int)$package['id'],
    'package_date_id' => (int)$date['id'],
    'party' => ['adults' => 2, 'children' => 1, 'infants' => 0],
    'tier' => $tiers, 'room' => $room, 'payment' => $payment,
    'name' => 'Counter Customer', 'phone' => '0771112222',
    'status' => 'booked', 'admin_notes' => 'Paid a deposit',
]);
check('a desk booking saves', $desk['ok'], true);
check('  it takes the seats (3 people)', $seatsOf((int)$date['id']), $before - 3);
$deskRow = App\Data\Enquiries::find((int)$desk['enquiryId']);
check('  it is confirmed immediately', $deskRow['status'], 'booked');
check('  it is marked as an office booking', $deskRow['source'], 'office');
check('  the deposit note is kept', $deskRow['admin_notes'], 'Paid a deposit');
check('  and it is priced like the website would', (int)$deskRow['total_lkr'] > 0, true);

// --- An office booking never loses its seats to the hold clock -------------
q('UPDATE enquiries SET created_at = ? WHERE id = ?', [gmdate('Y-m-d H:i:s', time() - 72 * 3600), (int)$desk['enquiryId']]);
$released = App\Data\Packages::releaseExpiredHolds(24);
check('the sweep runs', $released >= 0, true);
check('  an office booking is not expired', App\Data\Enquiries::find((int)$desk['enquiryId'])['status'], 'booked');
check('  its seats stay taken', $seatsOf((int)$date['id']), $before - 3);

// --- A website request, then confirming it --------------------------------
$web = App\Data\Enquiries::createBooking([
    'package_id' => (int)$package['id'], 'package_date_id' => (int)$date['id'],
    'tier' => $tiers, 'party' => ['adults' => 1, 'children' => 0, 'infants' => 0],
    'room' => $room, 'payment' => $payment, 'name' => 'Web Customer',
    'phone' => '0773334444', 'email' => 'w@example.com', 'notes' => '',
    'idempotency_key' => 'desk-' . uniqid(),
]);
check('a website booking arrives pending', App\Data\Enquiries::find((int)$web['enquiryId'])['status'], 'new');
$held = $seatsOf((int)$date['id']);

$confirm = App\Data\Enquiries::createDeskBooking([
    'enquiry_id' => (int)$web['enquiryId'],
    'package_id' => (int)$package['id'], 'package_date_id' => (int)$date['id'],
    'party' => ['adults' => 1, 'children' => 0, 'infants' => 0],
    'tier' => $tiers, 'room' => $room, 'payment' => $payment,
    'name' => 'Web Customer', 'status' => 'booked',
]);
check('confirming a request works', $confirm['ok'], true);
check('  it keeps the same reference', $confirm['reference'], $web['reference']);
check('  it becomes confirmed', App\Data\Enquiries::find((int)$web['enquiryId'])['status'], 'booked');
check('  and no extra seat was taken', $seatsOf((int)$date['id']), $held);
check('  it is marked confirmed, so the sweep leaves it alone',
    App\Data\Enquiries::find((int)$web['enquiryId'])['source'], 'confirmed');

// --- A request that lapses is marked expired and its seats return ---------
$lapsed = App\Data\Enquiries::createBooking([
    'package_id' => (int)$package['id'], 'package_date_id' => (int)$date['id'],
    'tier' => $tiers, 'party' => ['adults' => 2, 'children' => 0, 'infants' => 0],
    'room' => $room, 'payment' => $payment, 'name' => 'Never Called Back',
    'phone' => '0775556666', 'email' => '', 'notes' => '',
    'idempotency_key' => 'lapse-' . uniqid(),
]);
$whileHeld = $seatsOf((int)$date['id']);
q('UPDATE enquiries SET created_at = ? WHERE id = ?', [gmdate('Y-m-d H:i:s', time() - 48 * 3600), (int)$lapsed['enquiryId']]);
App\Data\Packages::releaseExpiredHolds(24);
check('a lapsed website request is marked expired', App\Data\Enquiries::find((int)$lapsed['enquiryId'])['status'], 'expired');
check('  and its seats go back on sale', $seatsOf((int)$date['id']), $whileHeld + 2);

// --- The clock the office reads -------------------------------------------
$now = gmdate('Y-m-d H:i:s');
check('a fresh hold reads as hours', hold_span($now, 24), '24 hours');
check('  an hour ago reads as one hour fewer', hold_span(gmdate('Y-m-d H:i:s', time() - 3600), 24), '23 hours');
check('  minutes are used under an hour',
    (bool)preg_match('/^[0-9]{1,2} minutes$/', hold_span(gmdate('Y-m-d H:i:s', time() - 24 * 3600 + 600), 24)), true);
check('  a lapsed hold says so', hold_span(gmdate('Y-m-d H:i:s', time() - 48 * 3600), 24), 'no time left');
check('hours left is numeric', hold_hours_left($now, 24) >= 23 && hold_hours_left($now, 24) <= 24, true);

// --- A bad desk booking is refused with a sentence ------------------------
$bad = App\Data\Enquiries::createDeskBooking([
    'package_id' => 999, 'package_date_id' => 0, 'party' => ['adults' => 1],
]);
check('a missing package is refused', $bad['ok'], false);
check('  with something readable', str_contains((string)$bad['error'], 'package'), true);

$noAdults = App\Data\Enquiries::createDeskBooking([
    'package_id' => (int)$package['id'], 'package_date_id' => (int)$date['id'],
    'party' => ['adults' => 0],
]);
check('zero adults is refused', $noAdults['ok'], false);

echo $failures === 0 ? "\nPASS — the office can take and confirm bookings safely\n" : "\nFAIL — $failures problem(s)\n";
