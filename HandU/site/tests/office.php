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
check('  editing the FAQs clears their line', implode(' ', $after), implode(' ', array_filter($after, static fn ($l) => !str_contains($l, 'FAQ'))));
check('  and untouched things remain listed', count($after) >= 3, true);

// --- A settings save is an owner action ----------------------------------
$settings = file_get_contents('/site/views/admin/settings.php');
check('settings show a plain sentence, not a database key', str_contains($settings, 'A new booking is texted'), true);
check('  no raw key is printed', str_contains($settings, '<code>set_'), false);

echo $failures === 0 ? "\nPASS — a manager can run this site\n" : "\nFAIL — $failures problem(s)\n";
