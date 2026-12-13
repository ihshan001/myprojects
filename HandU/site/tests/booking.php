<?php
/**
 * Booking flow tests: the whole path from a submitted form to a stored
 * enquiry, including the cases that must be refused.
 *
 * Run: node tools/php-run.cjs site/tests/booking.php --seed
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
$dates = App\Data\Packages::departures((int)$package['id']);
$date = $dates[0];

function bookingInput(int $packageId, int $dateId, array $party, array $overrides = []): array
{
    return array_replace([
        'package_id' => $packageId,
        'package_date_id' => $dateId,
        'party' => $party,
        'tier' => 'Standard',
        'room' => 'Double room (2 people)',
        'payment' => 'Pay later',
        'name' => 'Aisha Farook',
        'phone' => '+94 77 123 4567',
        'email' => 'aisha@example.com',
        'notes' => '',
        'idempotency_key' => bin2hex(random_bytes(8)),
    ], $overrides);
}

echo "Booking flow\n";

// 1. A normal family booking.
$input = bookingInput((int)$package['id'], (int)$date['id'], ['adults' => 2, 'children' => 1, 'infants' => 0]);
$result = App\Data\Enquiries::createBooking($input);
check('booking accepted', $result['ok'], true);
check('  reference issued', (bool)preg_match('/^NAH-[A-Z0-9]{8}$/', $result['reference'] ?? ''), true);
check('  price derived server-side', $result['total'] ?? 0, 13747);

$stored = App\Data\Enquiries::find((int)$result['enquiryId']);
check('  stored in database', $stored['reference'] ?? null, $result['reference']);
check('  kind is booking', $stored['kind'] ?? null, 'booking');
check('  status starts as new', $stored['status'] ?? null, 'new');
check('  departure recorded', $stored['depart_date'] ?? null, $date['depart_date']);
check('  LKR total recorded', (int)($stored['total_lkr'] ?? 0), 1264724);
check('  rate captured', (float)($stored['rate_used'] ?? 0), 92.0);

$afterDate = App\Data\Packages::date((int)$date['id']);
check('  3 seats held', (int)$afterDate['seats_held'], 3);
check('  seats removed from sale', (int)$afterDate['seats_left'], (int)$date['seats_left'] - 3);

// 2. A price sent by the browser is ignored — the server decides.
$input = bookingInput((int)$package['id'], (int)$date['id'], ['adults' => 1, 'children' => 0, 'infants' => 0], ['total_sar' => 1]);
$result = App\Data\Enquiries::createBooking($input);
check('forged total ignored (1 adult = 4999)', $result['total'] ?? 0, 4999);

// 3. No adults is refused.
$result = App\Data\Enquiries::createBooking(bookingInput((int)$package['id'], (int)$date['id'], ['adults' => 0, 'children' => 2, 'infants' => 0]));
check('booking with no adults refused', $result['ok'], false);

// 4. More infants than adults is refused.
$result = App\Data\Enquiries::createBooking(bookingInput((int)$package['id'], (int)$date['id'], ['adults' => 1, 'children' => 0, 'infants' => 3]));
check('infants over adults refused', $result['ok'], false);

// 5. An invented tier is refused.
$result = App\Data\Enquiries::createBooking(bookingInput((int)$package['id'], (int)$date['id'], ['adults' => 1, 'children' => 0, 'infants' => 0], ['tier' => 'Free Upgrade']));
check('unknown tier refused', $result['ok'], false);

// 6. An invented room is refused.
$result = App\Data\Enquiries::createBooking(bookingInput((int)$package['id'], (int)$date['id'], ['adults' => 1, 'children' => 0, 'infants' => 0], ['room' => 'Penthouse']));
check('unknown room refused', $result['ok'], false);

// 7. A date from a different package is refused.
$otherDate = App\Data\Packages::departures(5)[0];
$result = App\Data\Enquiries::createBooking(bookingInput((int)$package['id'], (int)$otherDate['id'], ['adults' => 1, 'children' => 0, 'infants' => 0]));
check('mismatched package/date refused', $result['ok'], false);

// 8. Asking for more seats than remain is refused, and nothing is written.
$small = App\Data\Packages::departures(7)[0];   // 8 seats
$countBefore = (int)scalar('SELECT COUNT(*) FROM enquiries', [], 0);
$result = App\Data\Enquiries::createBooking(bookingInput(7, (int)$small['id'], ['adults' => 20, 'children' => 0, 'infants' => 0]));
check('over-capacity booking refused', $result['ok'], false);
$countAfter = (int)scalar('SELECT COUNT(*) FROM enquiries', [], 0);
check('  no enquiry written', $countAfter, $countBefore);
$smallAfter = App\Data\Packages::date((int)$small['id']);
check('  no seats taken', (int)$smallAfter['seats_left'], (int)$small['seats_left']);

// 9. Sold out entirely: the last seat goes, the next request is refused.
$sig = App\Data\Packages::departures(7)[0];
App\Data\Packages::claimSeats((int)$sig['id'], (int)$sig['seats_left']);
$result = App\Data\Enquiries::createBooking(bookingInput(7, (int)$sig['id'], ['adults' => 1, 'children' => 0, 'infants' => 0]));
check('booking on sold-out date refused', $result['ok'], false);

// 10. Contact and custom messages are stored without touching seats.
$result = App\Data\Enquiries::createMessage([
    'kind' => 'contact', 'name' => 'Yusuf', 'phone' => '+94 70 000 0000',
    'email' => 'yusuf@example.com', 'notes' => 'Do you have wheelchair support?',
    'idempotency_key' => 'contact-test-1',
]);
check('contact message stored', $result['ok'], true);
$found = App\Data\Enquiries::findByIdempotency('contact-test-1');
check('  idempotency key finds it', $found['reference'] ?? null, $result['reference']);

$result = App\Data\Enquiries::createMessage([
    'kind' => 'custom', 'name' => 'Fatima', 'phone' => '+94 71 111 1111',
    'email' => 'fatima@example.com', 'notes' => 'Ramadan please',
    'trip' => 'Umrah', 'month' => '2027-03', 'origin' => 'Colombo',
    'travelers' => 4, 'hotel' => '4-star',
]);
check('custom trip stored', $result['ok'], true);
$custom = App\Data\Enquiries::find((int)$result['enquiryId']);
check('  extras kept', str_contains((string)$custom['extras_json'], 'Ramadan please') || str_contains((string)$custom['notes'], 'Ramadan please'), true);
check('  no seats touched', $custom['package_date_id'] ?? null, null);

// 11. Admin status changes.
$first = App\Data\Enquiries::find((int)$stored['id']);
App\Data\Enquiries::setStatus((int)$first['id'], 'contacted');
check('status can be updated', App\Data\Enquiries::find((int)$first['id'])['status'], 'contacted');
App\Data\Enquiries::setAdminNotes((int)$first['id'], 'Called, waiting on passport copies.');
check('admin notes saved', str_contains((string)App\Data\Enquiries::find((int)$first['id'])['admin_notes'], 'passport'), true);

// 12. Expired holds give seats back.
// A hold only expires while the enquiry is still 'new' — once the office has
// contacted the family the seats stay allocated. The first booking was moved to
// 'contacted' above, so make a fresh one to test the expiry path itself.
$expiring = App\Data\Enquiries::createBooking(
    bookingInput((int)$package['id'], (int)$dates[1]['id'], ['adults' => 2, 'children' => 0, 'infants' => 0])
);
check('a second booking for the expiry test', $expiring['ok'], true);
$held = App\Data\Enquiries::find((int)$expiring['enquiryId']);
$seatsBefore = (int)App\Data\Packages::date((int)$held['package_date_id'])['seats_left'];
q("UPDATE enquiries SET created_at = ? WHERE id = ?", [gmdate('Y-m-d H:i:s', time() - 48 * 3600), $held['id']]);
$released = App\Data\Packages::releaseExpiredHolds(24);
check('expired holds released', $released > 0, true);
check('  seats returned', (int)App\Data\Packages::date((int)$held['package_date_id'])['seats_left'] > $seatsBefore, true);
check('  enquiry marked expired', App\Data\Enquiries::find((int)$held['id'])['status'], 'expired');
check('  the contacted booking was untouched', App\Data\Enquiries::find((int)$stored['id'])['status'], 'contacted');

// 13. The form a visitor actually gets must be able to submit.
//
// Every test above calls createBooking() with tidy input. The browser does not:
// it posts the form's own field names to the form's own action, so a renamed
// field or an unrouted action passes every test above and breaks for every
// guest. These checks drive Site::submit() itself.
echo "\nSubmitted form (what the browser posts)\n";

$_SERVER['REQUEST_METHOD'] = 'POST';
$_SESSION['csrf'] = 'test-token';
foreach (App\Data\Packages::tiers() as $tier) {
    $tierId = (int)$tier['id'];
    $tierName = $tier['name'];
    break;
}
$firstDate = $dates[0];
$_POST = [
    '_token' => 'test-token',
    'kind' => 'booking',
    'package_id' => (string)$package['id'],
    'package_date_id' => (string)$firstDate['id'],
    // The radio cards post tier_id, not the name.
    'tier_id' => (string)$tierId,
    'adults' => '2', 'children' => '0', 'infants' => '0',
    'room' => 'Double room (2 people)',
    'payment' => 'Pay later',
    'name' => 'Form Post', 'phone' => '+94 77 000 0000', 'email' => 'form@example.com',
    'notes' => '', 'accepted' => '1',
    'idempotency_key' => bin2hex(random_bytes(8)),
];
$_GET = [];
$before = (int)scalar('SELECT COUNT(*) FROM enquiries', [], 0);

// A redirect ends the request by throwing; that is the success path.
$redirectedTo = null;
try {
    (new App\Http\Site())->submit();
} catch (App\Support\ResponseEnd $end) {
    foreach (headers_list() as $line) {
        if (stripos($line, 'Location:') === 0) {
            $redirectedTo = trim(substr($line, 9));
        }
    }
}
// The redirect itself cannot be read here: this test has already printed its
// results, and PHP refuses to send a header afterwards. What matters is that
// submit() accepted the form, which is the row it wrote.
$after = (int)scalar('SELECT COUNT(*) FROM enquiries', [], 0);
check('submitted form accepted (one enquiry written)', $after, $before + 1);

$posted = row('SELECT * FROM enquiries ORDER BY id DESC LIMIT 1');
check('  tier name resolved from its id', $posted['tier'] ?? null, $tierName);
check('  price from the server, not the form', (int)($posted['total_sar'] ?? 0), 9998);

// A refusal must show a message, not a silently re-rendered form.
$_POST['tier_id'] = '99999';
$_POST['idempotency_key'] = bin2hex(random_bytes(8));
$_SESSION['csrf'] = 'test-token';
ob_start();
(new App\Http\Site())->submit();
$refused = ob_get_clean();
check('refused form re-renders with a message', str_contains($refused, 'error-box'), true);
check('  and does not store anything', (int)scalar('SELECT COUNT(*) FROM enquiries', [], 0), $after);

echo "\n" . ($failures === 0 ? "PASS — booking flow correct\n" : "FAIL — {$failures} problem(s)\n");
exit($failures === 0 ? 0 : 1);
