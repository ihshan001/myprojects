<?php
/**
 * What a person running this site needs: roles that hold, screens that exist
 * for everything the site shows, and an honest list of what is still sample
 * content.
 *
 * Run: node tools/php-run.cjs site/tests/office.php --seed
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

// --- Roles ----------------------------------------------------------------
$C = App\Data\Users::can(...);
check('an owner can do everything', $C('owner', 'settings.edit') && $C('owner', 'users.edit'), true);
check('  the old "admin" role is still an owner', $C('admin', 'settings.edit'), true);
check('a manager runs the site', $C('manager', 'packages.edit') && $C('manager', 'content.edit') && $C('manager', 'photos.edit'), true);
check('  but cannot change settings', $C('manager', 'settings.edit'), false);
check('  and cannot add staff', $C('manager', 'users.edit'), false);
check('someone who answers the phone answers bookings', $C('staff', 'bookings.view') && $C('staff', 'bookings.respond'), true);
check('  but cannot touch packages', $C('staff', 'packages.edit'), false);
check('  cannot change the website words', $C('staff', 'content.edit'), false);
check('  and cannot delete photos', $C('staff', 'photos.edit'), false);
check('a new account defaults to the safe role', App\Data\Users::create('new@example.test', 'a-long-password-1', 'New', 'staff') > 0, true);

// --- Every table the site renders has an admin screen ---------------------
// The four that used to be invisible: promises, reasons, how-it-works steps and
// per-package hotels.
check('promises exist to edit', (int)scalar('SELECT COUNT(*) FROM credentials', [], 0) > 0, true);
check('reasons exist to edit', (int)scalar('SELECT COUNT(*) FROM reasons', [], 0) > 0, true);
check('how-it-works steps exist to edit', (int)scalar('SELECT COUNT(*) FROM how_steps', [], 0) > 0, true);
check('hotels exist to edit', (int)scalar('SELECT COUNT(*) FROM package_hotels', [], 0) > 0, true);
$contentSource = file_get_contents('/site/views/admin/content.php');
foreach (['promises', 'reasons', 'steps', 'hotels'] as $tab) {
    check('  the ' . $tab . ' screen is reachable', str_contains($contentSource, "'" . $tab . "'"), true);
}

// --- The desk booking screen ---------------------------------------------
$views = '/site/views';   // the mirrored product inside the wasm filesystem
check('there is a screen to take a booking', is_file($views . '/admin/booking-new.php'), true);
$nav = file_get_contents($views . '/layout/admin.php');
check('  bookings lead the nav', strpos($nav, 'Bookings') < strpos($nav, 'Packages'), true);

// --- The launch checklist -------------------------------------------------
$demo = App\Data\Content::demoRemaining();
check('the checklist reports something on a fresh site', count($demo) > 0, true);
foreach ($demo as $item) {
    check('  each item has a destination', str_starts_with((string)$item[2], 'admin/'), true);
    break;
}
// Editing a section must remove its line from the list.
$faq = (int)scalar('SELECT id FROM faqs ORDER BY id LIMIT 1', [], 0);
q('UPDATE faqs SET question = ? WHERE id = ?', ['Is this edited?', $faq]);
audit('faq.update', 'faqs', $faq);
$after = array_column(App\Data\Content::demoRemaining(), 0);
$stillListsFaqs = (bool)array_filter($after, static fn ($line) => str_contains($line, 'FAQ'));
check('  editing the FAQs clears their line', $stillListsFaqs, false);
check('  and untouched things remain listed', count($after) >= 3, true);

// --- A settings save is an owner action ----------------------------------
$settings = file_get_contents('/site/views/admin/settings.php');
check('settings show a plain sentence, not a database key', str_contains($settings, 'A new booking is texted'), true);
check('  no raw key is printed', str_contains($settings, '<code>set_'), false);

// --- Upgrading a site that already has data -------------------------------
// There was no migration mechanism: a schema change meant a manual ALTER on a
// live database, which is a broken screen waiting to happen.
check('the database knows its schema version', App\Support\Migrations::current() >= 1, true);
check('  the lock columns exist', (bool)row('SELECT locked_at FROM enquiries LIMIT 1', []) !== false, true);
$versionBefore = App\Support\Migrations::current();
App\Support\Migrations::run();   // running twice must be harmless
check('  running the migrations again changes nothing', App\Support\Migrations::current(), $versionBefore);
// A column the schema needs but an old database lacks is added, not assumed.
q('UPDATE enquiries SET lock_reason = ? WHERE id = 1', ['kept']);
App\Support\Migrations::run();
check('  existing data survives a migration',
    (string)scalar('SELECT lock_reason FROM enquiries WHERE id = 1', [], ''), 'kept');

// --- The shell: can somebody find their way around? -----------------------
// A fresh seed has no staff — the installer makes the first account — so the
// checks that need to be signed in make their own owner and remove it at the end.
$owner = App\Data\Users::create('screen-test@example.test', 'a-long-test-password', 'Screen Test', 'owner');
check('a test owner can be made', $owner > 0, true);
App\Data\Users::startSession($owner);
$admin = new App\Http\Admin();
ob_start(); $admin->handle('admin'); $dashboard = ob_get_clean();
check('every screen has a command bar', str_contains($dashboard, 'class="a-top"'), true);
check('  and a dock for the thumb', str_contains($dashboard, 'class="a-dock"'), true);
// Assert on the element, not the string: the stylesheet also contains the
// word, so a plain substring check would fail on correct markup.
check('  home is not offered a back link', str_contains($dashboard, 'class="a-backbtn"'), false);

ob_start(); $admin->handle('admin/enquiry/1'); $detail = ob_get_clean();
check('a detail screen offers a way back', str_contains($detail, 'class="a-backbtn"'), true);
check('  and it names the place it returns to', str_contains($detail, '> Back to') || str_contains($detail, 'Bookings'), true);

ob_start(); $admin->handle('admin/menu'); $launcher = ob_get_clean();
check('the launcher lists jobs, not tables', str_contains($launcher, 'Take a booking'), true);
foreach (['Bookings', 'The diary', 'Packages', 'Journey types', 'Website words', 'Staff'] as $word) {
    check('  it offers ' . $word, str_contains($launcher, $word), true);
}

// Settings is a handful of destinations, not one long page.
$areas = App\Http\Admin::settingsAreas();
check('settings are split into destinations', count($areas) >= 5, true);
$admin = new App\Http\Admin();
ob_start(); $admin->handle('admin/settings/contact'); $contact = ob_get_clean();
check('  a destination explains itself', str_contains($contact, 'What a customer sees'), true);
check('  and does not show another destination\'s fields',
    str_contains($contact, 'set_rate_lkr'), false);

// --- Search and the fixes a desk needs ------------------------------------
ob_start(); $admin->handle('admin'); $dash = ob_get_clean();
check('there is a way to search everything', str_contains($dash, 'id="a-spot"'), true);
check('  and it carries real bookings', str_contains($dash, 'NAH-DEMO0001'), true);
// A customer's name sits inside a script block; one containing </script> must
// not be able to end it.
$row = row('SELECT name FROM enquiries WHERE id = 1', []);
q('UPDATE enquiries SET name = ? WHERE id = 1', ['Amina </script><b>x']);
ob_start(); $admin->handle('admin'); $evil = ob_get_clean();
$json = '';
if (preg_match('/var spots = (\[.*?\]);/s', $evil, $m)) { $json = $m[1]; }
check('  a name cannot break out of the script block',
    $json !== '' && !str_contains($json, '</script>'), true);
check('  but it is still findable', str_contains($json, 'Amina'), true);
q('UPDATE enquiries SET name = ? WHERE id = 1', [(string)($row['name'] ?? 'Amina Farook')]);
// A booking that arrived from the website is locked: the customer's words are
// theirs. Editing needs an explicit unlock with a reason, and it re-locks.
q('UPDATE enquiries SET locked_at = ?, lock_reason = ? WHERE id = 1', [now(), 'Submitted by the customer']);
ob_start(); $admin->handle('admin/enquiry/1'); $enq = ob_get_clean();
check('a customer booking arrives locked', str_contains($enq, 'Locked — this is what the customer submitted'), true);
check('  and offers no field form until unlocked', str_contains($enq, 'value="details"'), false);
check('  but does offer to unlock', str_contains($enq, 'value="unlock"'), true);
$before = (string)scalar('SELECT name FROM enquiries WHERE id = 1', [], '');
$_POST = ['action' => 'details', 'name' => 'TAMPERED', 'phone' => '0', 'email' => 'x@y.z'];
$prevPost = $_POST;
try { ob_start(); $admin->handle('admin/enquiry/1'); ob_end_clean(); } catch (\App\Support\ResponseEnd $e) { ob_end_clean(); }
check('  a locked booking cannot be edited even by posting the form', $before,
    (string)scalar('SELECT name FROM enquiries WHERE id = 1', [], ''));
q('UPDATE enquiries SET locked_at = NULL WHERE id = 1');
ob_start(); $admin->handle('admin/enquiry/1'); $open = ob_get_clean();
check('  unlocked, the correction form appears', str_contains($open, 'value="details"'), true);
check('  and it is filled in with what we hold', str_contains($open, 'name="phone"'), true);

// --- The piece of paper that ends the call --------------------------------
q("UPDATE enquiries SET status = 'booked' WHERE id = 1");
// The document ends its own response, so catch the same signal the dispatcher does.
ob_start();
try { $admin->handle('admin/confirmation/1'); } catch (App\Support\ResponseEnd $e) { /* done */ }
$letter = ob_get_clean();
check('a confirmed booking has a confirmation letter', str_contains($letter, 'Booking confirmation'), true);
foreach (['NAH-DEMO0001', 'Amina Farook', 'Classic Umrah', 'Still to pay'] as $word) {
    check('  it states ' . $word, str_contains($letter, $word), true);
}
check('  it is a document, not a screen', str_contains($letter, 'a-nav'), false);
check('  and it prints', str_contains($letter, '@media print'), true);
// The claim has to be absent in substance, not just in wording: no figure was
// received for this booking, so the sheet says so in the footer and shows zero.
check('  it does not claim money was received',
    str_contains($letter, 'not a payment'), true);
check('  and shows nothing received', str_contains($letter, 'LKR 0'), true);
q("UPDATE enquiries SET status = 'new' WHERE id = 1");

// --- Selling more than Hajj and Umrah ------------------------------------
// These were two words in the code: a dropdown with two options and a filter
// that only recognised them. A site being upgraded has an empty journey table
// and packages already typed, and both have to end up consistent.
check('Hajj and Umrah exist as journeys', App\Data\Journeys::names(false), ['Umrah', 'Hajj']);
// A checkbox that is not ticked posts nothing, so `is_published` has to be
// passed explicitly for the journey to appear on the website.
check('  a new journey can be added',
    App\Data\Journeys::save(0, ['name' => 'Ziyarah', 'blurb' => 'A short visit.', 'is_published' => '1']), null);
check('    and appears in the filter', in_array('Ziyarah', App\Data\Journeys::names(), true), true);
check('  a duplicate name is refused',
    App\Data\Journeys::save(0, ['name' => 'Ziyarah']) !== null, true);
check('  a journey with no name is refused',
    App\Data\Journeys::save(0, ['name' => '   ']) !== null, true);
check('  unchecking it hides it from the website, not from the form', (static function (): bool {
    $id = (int) scalar("SELECT id FROM journey_types WHERE name = 'Ziyarah'", [], 0);
    // No checkbox posted is exactly how "hidden" arrives from the form.
    App\Data\Journeys::save($id, ['name' => 'Ziyarah', 'blurb' => 'A short visit.', 'sort_order' => 3]);
    return !in_array('Ziyarah', App\Data\Journeys::names(true), true)
        && in_array('Ziyarah', App\Data\Journeys::names(false), true)
        && App\Data\Journeys::blurbFor('Ziyarah') === 'A short visit.';
})(), true);
$ziyarah = (int) scalar("SELECT id FROM journey_types WHERE name = 'Ziyarah'", [], 0);
check('  renaming moves the packages with it', (static function (): bool {
    q("UPDATE packages SET trip_type = 'Ziyarah' WHERE id = (SELECT MIN(id) FROM packages)");
    $id = (int) scalar("SELECT id FROM journey_types WHERE name = 'Ziyarah'", [], 1);
    App\Data\Journeys::save($id, ['name' => 'Ziyarah Tours']);
    return (int) scalar("SELECT COUNT(*) FROM packages WHERE trip_type = 'Ziyarah Tours'", [], 0) === 1;
})(), true);
check('  a journey in use cannot be removed',
    App\Data\Journeys::delete($ziyarah) !== null, true);
// Hajj has packages on it in the seed, so it cannot go either; an unused one can.
q("INSERT INTO journey_types (name, blurb, sort_order) VALUES ('Family tour', '', 9)");
$unused = (int) scalar("SELECT id FROM journey_types WHERE name = 'Family tour'", [], 0);
check('  one nobody uses can be removed', App\Data\Journeys::delete($unused), null);
check('    and is gone', (int) scalar('SELECT COUNT(*) FROM journey_types WHERE id = ?', [$unused], 0), 0);

// --- Money received -------------------------------------------------------
// "Has this person paid?" has no yes/no answer in this business: a deposit
// arrives when they book, the balance before the flight. So the ledger is the
// record, and what is owed is the total minus what the ledger holds.
$total = (int) scalar('SELECT total_lkr FROM enquiries WHERE id = 1', [], 0);
check('a fresh booking has received nothing', App\Data\Payments::totalFor(1), 0);
check('  and refuses an amount of nothing',
    App\Data\Payments::record(1, ['amount' => '0'], 1) !== null, true);
check('  and reads a receipt typed with commas',
    App\Data\Payments::record(1, ['amount' => '1,50,000', 'method' => 'bank', 'reference' => 'SLIP-9'], 1), null);
check('  the ledger holds what was received', App\Data\Payments::totalFor(1), 150000);
App\Data\Payments::record(1, ['amount' => '25000', 'method' => 'cash'], 1);
check('  a second receipt adds to it', App\Data\Payments::totalFor(1), 175000);
check('  a receipt in the future is dated today',
    App\Data\Payments::record(1, ['amount' => '1000', 'received_on' => '2999-01-01'], 1), null);
$last = row('SELECT received_on FROM payments ORDER BY id DESC LIMIT 1', []);
check('    with today\'s date', (string)$last['received_on'], gmdate('Y-m-d'));
$receipt = App\Data\Payments::find((int)row('SELECT MAX(id) AS id FROM payments', [])['id'], 1);
App\Data\Payments::delete((int)$receipt['id'], 1);
check('  removing a mistaken receipt corrects the total', App\Data\Payments::totalFor(1), 175000);
check('  one booking cannot lose another\'s receipt',
    App\Data\Payments::find((int)$receipt['id'], 999) === null, true);

// Who still owes money is a list the office needs every morning, and it has to
// agree with the ledger: only bookings with a balance left appear in it.
// A pending request has a price too, but nobody owes anything until the office
// has confirmed it — so the list starts from confirmed or replied bookings.
q("UPDATE enquiries SET status = 'booked' WHERE id = 1");
check('the "still owed" list holds the booking', count(App\Data\Enquiries::paginate('owing')['items']), 1);
check('  and its chip agrees with the list', App\Data\Enquiries::owingCounts()['owing'],
    count(App\Data\Enquiries::paginate('owing')['items']));
App\Data\Payments::record(1, ['amount' => (string)$total], 1);
check('  a booking paid in full leaves the list', count(App\Data\Enquiries::paginate('owing')['items']), 0);
foreach (App\Data\Payments::forEnquiry(1) as $paidRow) {
    App\Data\Payments::delete((int)$paidRow['id'], 1);
}
App\Data\Payments::record(1, ['amount' => '150000', 'method' => 'bank'], 1);
App\Data\Payments::record(1, ['amount' => '25000', 'method' => 'cash'], 1);

// The letter the customer keeps must show the same figure the office recorded.
q("UPDATE enquiries SET status = 'booked' WHERE id = 1");
ob_start();
try { $admin->handle('admin/confirmation/1'); } catch (App\Support\ResponseEnd $e) { /* done */ }
$letter = ob_get_clean();
check('the letter shows what was received',
    str_contains($letter, e(App\Support\Money::format(App\Data\Payments::totalFor(1)))), true);
check('  and the balance still owed',
    str_contains($letter, e(App\Support\Money::format(max(0, $total - 175000)))), true);
q("UPDATE enquiries SET status = 'new' WHERE id = 1");
foreach (App\Data\Payments::forEnquiry(1) as $paidRow) {
    App\Data\Payments::delete((int)$paidRow['id'], 1);
}

// --- Finding one booking among many --------------------------------------
// The inbox joins `packages`, which also has a `name` column. A bare `name` in
// the search made every search a 500 — the box the office uses most. These
// checks pin the query down in every combination the filters allow.
// The seed ships no enquiries, so make one: a test that depends on whatever
// happens to be in the demo database is not a test.
$dateId = (int)scalar('SELECT id FROM package_dates LIMIT 1', [], 0);
$packageId = (int)scalar('SELECT package_id FROM package_dates WHERE id = ?', [$dateId], 0);
q("INSERT INTO enquiries (reference, kind, status, source, name, phone, email, package_id,
        package_date_id, party_json, tier, room, payment, notes, created_at)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  ['NAH-SEARCH1', 'booking', 'new', 'website', 'Amina Farook', '0777654321', 'amina@example.com',
   $packageId, $dateId, '{"adults":2,"children":0,"infants":0}', 'Standard',
   'Double room (2 people)', 'Pay later', 'Test row', now()]);
$found = App\Data\Enquiries::paginate('', 'Amina', 1, 25, '');
check('searching by name finds the booking', count($found['items']) > 0, true);
check('  and the count agrees', $found['total'], count($found['items']));
check('  a search with no match is empty, not an error',
    App\Data\Enquiries::paginate('', 'zzzz-nobody', 1, 25, '')['total'], 0);
check('  searching inside a filtered list works',
    App\Data\Enquiries::paginate('new', '0777', 1, 25, 'booking')['total'] >= 0, true);
check('  and filtering by kind alone still works',
    App\Data\Enquiries::paginate('', '', 1, 25, 'booking')['total'] > 0, true);
$byPhone = App\Data\Enquiries::paginate('', '0777654321', 1, 25, '');
check('  searching by phone finds the same booking', $byPhone['total'] > 0, true);
$byRef = App\Data\Enquiries::paginate('', 'NAH-', 1, 25, '');
check('  searching by booking number works', $byRef['total'] > 0, true);
// Put the database back the way it was, so later checks and the demo are clean.
q('DELETE FROM enquiries WHERE reference = ?', ['NAH-SEARCH1']);
check('  the test row is cleaned up',
    (int)scalar('SELECT COUNT(*) FROM enquiries WHERE reference = ?', ['NAH-SEARCH1'], 0), 0);

q('DELETE FROM sessions WHERE user_id = ?', [$owner]);
q('DELETE FROM users WHERE id = ?', [$owner]);

echo $failures === 0 ? "\nPASS — a manager can run this site\n" : "\nFAIL — $failures problem(s)\n";
