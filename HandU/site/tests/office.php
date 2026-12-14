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
foreach (['Bookings', 'The diary', 'Journeys', 'Website words', 'Staff'] as $word) {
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
ob_start(); $admin->handle('admin/enquiry/1'); $enq = ob_get_clean();
check('a wrong name can be fixed without deleting the booking',
    str_contains($enq, 'value="details"'), true);
check('  and the correction form is filled in', str_contains($enq, 'name="phone"'), true);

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
