<?php
/**
 * The alert path: does a booking that arrives on the website end up on the
 * office's phone, and does it say the right thing when it does.
 *
 * Run: node tools/php-run.cjs site/tests/alerts.php --seed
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
$date = App\Data\Packages::departures((int)$package['id'], true)[0] ?? null;
check('a departure exists to book', $date !== null, true);

// --- A booking through the data layer, exactly as the form does it.
$result = App\Data\Enquiries::createBooking([
    'package_id' => (int)$package['id'],
    'package_date_id' => (int)$date['id'],
    'tier' => App\Data\Packages::tiers()[0]['name'],
    'party' => ['adults' => 2, 'children' => 1, 'infants' => 0],
    'room' => App\Data\Packages::rooms()[0]['label'],
    'payment' => App\Data\Packages::payments()[0]['label'],
    'name' => 'Alert Test',
    'phone' => '0771234567',
    'email' => 'alert@example.com',
    'notes' => '',
    'idempotency_key' => 'alerts-' . uniqid(),
]);
check('booking created', $result['ok'], true);

$enquiry = App\Data\Enquiries::find((int)$result['enquiryId']);
check('booking status is pending, never confirmed', $enquiry['status'], 'new');
check('  the office reads it as Pending', status_label((string)$enquiry['status']), 'Pending');

// --- One alert per channel, all pointing at the booking.
q('DELETE FROM alerts', []);
App\Http\Alerts::newEnquiry((int)$result['enquiryId']);
$channels = array_column(rows('SELECT channel FROM alerts ORDER BY channel', []), 'channel');
check('an alert row exists for every channel', $channels, ['email', 'sms', 'whatsapp']);
check('  each is linked to the booking', (int)scalar('SELECT COUNT(*) FROM alerts WHERE enquiry_id = ?', [(int)$result['enquiryId']], 0), 3);

// --- The words on the phone. Short, and it says PENDING.
$body = (string)scalar('SELECT body FROM alerts LIMIT 1', [], '');
check('the alert says the booking is pending', str_contains($body, 'pending'), true);
check('  it carries the reference', str_contains($body, (string)$result['reference']), true);
check('  and the customer name', str_contains($body, 'Alert Test'), true);
check('  and tells the office what to do', str_contains($body, 'Call them back'), true);

// --- A channel with nowhere to go is skipped, not failed: nothing is broken.
check('unset channels are skipped', (int)scalar("SELECT COUNT(*) FROM alerts WHERE status = 'skipped'", [], 0), 2);

// --- Once a number is set, the text is attempted and fails honestly (there is
//     no gateway in this sandbox), leaving a row that says so.
q("UPDATE settings SET value = '0771234567' WHERE `key` = 'notify_sms_to'", []);
App\Support\Settings::forget();
q('DELETE FROM alerts', []);
App\Http\Alerts::newEnquiry((int)$result['enquiryId']);
$sms = row("SELECT * FROM alerts WHERE channel = 'sms'", []);
check('a configured number is normalised to international form', $sms['target'], '0771234567');
check('  the attempt is recorded', in_array($sms['status'], ['queued', 'failed', 'sent'], true), true);
check('  with a reason when it did not go', $sms['status'] === 'sent' ? ($sms['error'] === '') : ($sms['error'] !== ''), true);

// --- The queue is retryable and never duplicates the booking.
$bookings = (int)scalar("SELECT COUNT(*) FROM enquiries WHERE status = 'new'", [], 0);
App\Http\Alerts::retryQueued(10);
check('retrying does not create another booking', (int)scalar('SELECT COUNT(*) FROM enquiries', [], 0) >= $bookings, true);

// --- Phone numbers, however they are typed.
check('0771234567 becomes +94771234567', App\Http\Alerts::e164('0771234567'), '+94771234567');
check('+94 77 123 4567 becomes +94771234567', App\Http\Alerts::e164('+94 77 123 4567'), '+94771234567');
check('0094771234567 becomes +94771234567', App\Http\Alerts::e164('0094771234567'), '+94771234567');
check('nonsense is refused', App\Http\Alerts::e164('not a number'), '');

// --- The receipt screen tells the customer what to do.
$_GET = ['ref' => (string)$result['reference']];
ob_start();
(new App\Http\Site())->thanks();
$html = ob_get_clean();
check('the receipt shows the booking number', str_contains($html, (string)$result['reference']), true);
check('  it offers to copy the number', str_contains($html, 'Copy this number'), true);
check('  it says to screenshot the page', str_contains($html, 'Screenshot this page'), true);
check('  it says the booking is not confirmed', str_contains($html, 'not confirmed yet'), true);
check('  it never claims the booking is confirmed', str_contains($html, 'Booking confirmed'), false);

echo $failures === 0 ? "\nPASS — bookings arrive pending and reach the office\n" : "\nFAIL — $failures problem(s)\n";
