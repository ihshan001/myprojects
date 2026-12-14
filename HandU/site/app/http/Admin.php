<?php
/**
 * The admin area: everything on the site, editable.
 *
 * Routes are flat and explicit rather than a mini-framework, because this has
 * to be readable by whoever maintains it next.
 *
 *   /admin                  dashboard
 *   /admin/packages         list
 *   /admin/package/{id}     edit one  (id = 0 to create)
 *   /admin/departures       every package's dates, for the diary
 *   /admin/departures/{id}  one package's dates, with its calendar
 *   /admin/enquiries        inbox
 *   /admin/enquiry/{id}     one enquiry
 *   /admin/content          pages, FAQs, benefits, reviews
 *   /admin/settings         every string on the site
 *   /admin/media            photos
 *   /admin/users            staff accounts
 *   /admin/audit            who changed what
 */

declare(strict_types=1);

namespace App\Http;

use App\Data\Content;
use App\Data\Enquiries;
use App\Data\Journeys;
use App\Data\Packages;
use App\Data\Payments;
use App\Data\Users;
use App\Http\Alerts;
use App\Support\Icons;
use App\Support\Media;
use App\Support\Photo;
use App\Support\Settings;
use App\Support\View;

final class Admin
{
    public function handle(string $path): void
    {
        $user = Users::requireLogin();
        $path = trim($path, '/');
        $segments = $path === '' ? [] : explode('/', $path);
        // Drop the 'admin' prefix.
        if (($segments[0] ?? '') === 'admin') {
            array_shift($segments);
        }
        $route = $segments[0] ?? '';

        // Tell the shell which screen it is drawing. The layout could read the
        // request URI instead, but then a controller rendered outside a request
        // (a test, a CLI job) would silently lose its back link.
        // Handle() is called with the full path ('admin/enquiry/1'), so strip the
        // prefix rather than adding it again.
        $adminPath = $path === '' ? 'admin' : (str_starts_with($path, 'admin') ? $path : 'admin/' . $path);
        \App\Support\View::share('adminPath', $adminPath);
        \App\Support\View::share('searchIndex', $this->searchIndex());
        // How many people are waiting, on every screen. One number, read once,
        // so somebody answering a question on the Settings page can still see
        // that a customer is waiting.
        \App\Support\View::share('awaitingCount', (int)scalar(
            "SELECT COUNT(*) FROM enquiries WHERE kind = 'booking' AND status = 'new'", [], 0
        ));

        match ($route) {
            ''            => $this->dashboard($user),
            'packages'    => $this->packages($user),
            // What the agency sells: Hajj, Umrah, and whatever it adds next.
            'journeys'    => $this->journeys($user),
            'package'     => $this->packageForm($user, (int)($segments[1] ?? 0)),
            'departures'  => $this->departures($user, (int)($segments[1] ?? 0)),
            'enquiries'   => $this->enquiries($user),
            'booking'     => $this->bookingNew($user, (int)($segments[2] ?? 0) ?: (int)get('from')),
            // A departure sheet, printed or saved as PDF for the guide.
            'departure'   => $this->departurePrint($user, (int)($segments[1] ?? 0), (int)($segments[2] ?? 0),
                                                   ($segments[3] ?? '') === 'print'),
            // The sheet that ends the phone call: what the customer takes away.
            'confirmation' => $this->confirmation($user, (int)($segments[1] ?? 0)),
            'enquiry'     => $this->enquiry($user, (int)($segments[1] ?? 0)),
            'content'     => $this->content($user, $segments[1] ?? ''),
            // The launcher: jobs, not tables.
            'menu'        => $this->menu($user),
            'settings'    => $this->settings($user, (string)($segments[1] ?? '')),
            'media'       => $this->media($user),
            'users'       => $this->users($user),
            'audit'       => $this->audit($user),
            default       => $this->notFound(),
        };
    }

    /**
     * Everything a person might want to jump to, as [label, hint, url].
     *
     * Built per request from the data that exists, never cached: a booking made
     * a minute ago should be findable a minute later. Kept to a few hundred
     * entries — this is a shortcut, not a search engine.
     */
    private function searchIndex(): array
    {
        $out = [
            ['Take a booking', 'Phone a customer, enter it at the desk', url('admin/booking/new')],
            ['Bookings', 'Pending first', url('admin/enquiries?kind=booking')],
            ['Messages', 'From the contact form', url('admin/enquiries?kind=contact')],
            ['Journeys', 'Packages and prices', url('admin/packages')],
            ['Departure dates', 'The whole diary', url('admin/departures')],
            ['Website words', 'Headings, FAQs, promises, policies', url('admin/content')],
            ['Photos', 'The picture library', url('admin/media')],
            ['Staff', 'Who can sign in', url('admin/users')],
            ['Activity', 'What changed and when', url('admin/audit')],
        ];
        foreach (self::settingsAreas() as $key => $info) {
            $out[] = [$info['label'], 'Settings', url('admin/settings/' . $key)];
        }
        foreach (rows('SELECT id, reference, name, phone, kind FROM enquiries ORDER BY id DESC LIMIT 150') as $row) {
            $out[] = [
                $row['reference'] . ' · ' . $row['name'],
                ($row['kind'] === 'booking' ? 'Booking' : 'Message') . ' · ' . $row['phone'],
                url('admin/enquiry/' . (int)$row['id']),
            ];
        }
        foreach (rows('SELECT id, name FROM packages ORDER BY id') as $row) {
            $out[] = [$row['name'], 'Journey', url('admin/package/' . (int)$row['id'])];
        }
        return $out;
    }

    /**
     * The launcher — the home screen of the back office on a phone.
     *
     * Deliberately made of verbs. Somebody who runs this alone thinks "I need
     * to take a booking", not "I need the enquiries table".
     */
    private function menu(array $user): void
    {
        Users::requireAbility($user, 'dashboard.view');
        View::admin('menu', [
            'pageTitle' => 'Menu',
            'menuTitle' => 'Menu',
            'user' => $user,
            'role' => (string)$user['role'],
            'counts' => [
                'pending' => (int)scalar(
                    "SELECT COUNT(*) FROM enquiries WHERE kind = 'booking' AND status = 'new'", [], 0
                ),
            ],
        ]);
    }

    // ------------------------------------------------------------ dashboard

    private function dashboard(array $user): void
    {
        // Housekeeping happens on the screen the office looks at daily.
        $released = Packages::releaseExpiredHolds(Settings::int('hold_hours', 24));

        View::admin('dashboard', [
            'pageTitle' => 'Today',
            'user' => $user,
            'counts' => Enquiries::counts(),
            'recent' => Enquiries::paginate('', '', 1, 6)['items'],
            'packageCount' => count(Packages::all(true)),
            'departureCount' => (int)scalar(
                'SELECT COUNT(*) FROM package_dates WHERE depart_date >= ? AND seats_left > 0',
                [gmdate('Y-m-d')],
                0
            ),
            'released' => $released,
            'revenue' => (int)scalar("SELECT COALESCE(SUM(total_lkr),0) FROM enquiries WHERE status = 'booked'", [], 0),
            // What has actually been collected. A booking's total is a promise;
            // this is the money. The two together are the first thing the
            // owner asks, so both are on the dashboard.
            'collected' => (int)scalar(
                "SELECT COALESCE(SUM(p.amount_lkr),0) FROM payments p
                 JOIN enquiries e ON e.id = p.enquiry_id WHERE e.status = 'booked'", [], 0),
            // The next six departures, with how full each is — the first thing
            // the office asks at the start of a day.
            'nextDepartures' => array_slice(Packages::departuresForAdmin('upcoming'), 0, 6),
            // Did the alerts actually leave? A failed one is visible here rather
            // than being discovered a week later.
            // The queue that actually matters: pending website requests, oldest
            // first, with how long their seats have left.
            'waiting' => rows(
                "SELECT e.*, p.name AS package_name FROM enquiries e
                   LEFT JOIN packages p ON p.id = e.package_id
                  WHERE e.status = 'new' AND e.kind = 'booking'
                  ORDER BY e.created_at LIMIT 6"
            ),
            'holdHours' => Settings::int('hold_hours', 24),
            'demoRemaining' => Content::demoRemaining(),
            'alertCounts' => Alerts::summary(),
            'alertFailures' => rows(
                'SELECT a.*, e.reference FROM alerts a LEFT JOIN enquiries e ON e.id = a.enquiry_id
                 WHERE a.status IN (?, ?) ORDER BY a.id DESC LIMIT 5',
                ['failed', 'queued']
            ),
            'alertTargets' => [
                'sms' => setting('notify_sms_to', ''),
                'whatsapp' => setting('notify_whatsapp_to', ''),
                'email' => setting('notify_email', ''),
            ],
        ]);
    }

    // ------------------------------------------------------------- packages

    private function packages(array $user): void
    {
        Users::requireAbility($user, 'packages.view');
        if (is_post()) {
            csrf_check();
            Users::requireAbility($user, 'packages.edit');
            $action = post('action');
            $id = int_post('id');

            if ($action === 'delete' && $id) {
                q('DELETE FROM packages WHERE id = ?', [$id]);
                audit('package.delete', 'packages', $id, post('name'));
                flash('Package deleted.');
            }
            if ($action === 'toggle' && $id) {
                q('UPDATE packages SET is_published = 1 - is_published WHERE id = ?', [$id]);
                audit('package.toggle', 'packages', $id);
                flash('Visibility updated.');
            }
            if ($action === 'duplicate' && $id) {
                $source = Packages::find($id);
                if ($source) {
                    $newId = $this->duplicatePackage($source);
                    audit('package.duplicate', 'packages', $newId, $source['name']);
                    flash('Package duplicated.');
                }
            }
            redirect('/admin/packages');
        }

        View::admin('packages', [
            'pageTitle' => 'Journeys',
            'user' => $user,
            'packages' => Packages::all(true),
        ]);
    }

    private function duplicatePackage(array $source): int
    {
        $slug = $source['slug'] . '-copy';
        $n = 2;
        while (scalar('SELECT COUNT(*) FROM packages WHERE slug = ?', [$slug], 0) > 0) {
            $slug = $source['slug'] . '-copy-' . $n++;
        }
        q(
            'INSERT INTO packages (slug, trip_type, name, cover_image, price_sar, days, stars, description,
                route, group_size, is_published, is_featured, featured_label, sort_order, created_at, updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,0,0,"",?,?,?)',
            [
                $slug, $source['trip_type'], $source['name'] . ' (copy)', $source['cover_image'],
                $source['price_sar'], $source['days'], $source['stars'], $source['description'],
                $source['route'], $source['group_size'], (int)$source['sort_order'] + 1, now(), now(),
            ]
        );
        return (int)db()->lastInsertId();
    }

    private function packageForm(array $user, int $id): void
    {
        Users::requireAbility($user, 'packages.view');
        if (is_post()) {
            Users::requireAbility($user, 'packages.edit');
        }
        $errors = [];
        $photoNote = '';

        if (is_post()) {
            csrf_check();
        }

        // A photo can arrive with the package, so adding one is a single screen
        // instead of "save, then go to Photos, then come back".
        if (is_post() && !empty($_FILES['photo']['name'])) {
            $upload = $this->handleUpload();
            if ($upload['ok']) {
                $photoNote = ' Photo added: ' . ($upload['note'] ?? '');
                $_POST['cover_image'] = $upload['slug'];
            } else {
                $errors[] = $upload['error'];
            }
        }

        if (is_post()) {
            $errors = array_merge($errors, $this->savePackage($id));
            if (!$errors) {
                flash('Package saved.' . $photoNote);
                redirect('/admin/packages');
            }
        }

        $package = $id > 0 ? Packages::find($id) : $this->blankPackage();
        if (!$package) {
            $this->notFound();
            return;
        }

        View::admin('package-form', [
            'pageTitle' => $id > 0 ? 'Editing ' . ($package['name'] ?? 'a journey') : 'A new journey',
            'user' => $user,
            'package' => $package,
            'isNew' => $id === 0,
            'errors' => $errors,
            'media' => rows('SELECT slug, alt, category FROM media ORDER BY sort_order, id'),
            'includes' => $id > 0 ? Packages::includes($id) : [],
            'hotels' => $id > 0 ? Packages::hotels($id) : [],
            'dates' => $id > 0 ? rows('SELECT * FROM package_dates WHERE package_id = ? ORDER BY depart_date', [$id]) : [],
        ]);
    }

    private function blankPackage(): array
    {
        return [
            'id' => 0, 'slug' => '', 'trip_type' => 'Umrah', 'name' => '', 'cover_image' => '',
            'price_sar' => 0, 'days' => 10, 'stars' => 3, 'description' => '',
            'route' => 'Jeddah · Makkah · Madinah', 'group_size' => 40,
            'is_published' => 0, 'is_featured' => 0, 'featured_label' => '', 'sort_order' => 99,
        ];
    }

    /** @return array<int, string> validation errors */
    private function savePackage(int $id): array
    {
        $errors = [];
        $name = post('name');
        $slug = post('slug');
        $price = int_post('price_sar');
        $days = int_post('days');
        $stars = int_post('stars');
        $type = post('trip_type', 'Umrah');
        // What this package was called before the edit, so that renaming a
        // journey does not turn a routine save into a validation error.
        $oldType = $id > 0
            ? (string) scalar('SELECT trip_type FROM packages WHERE id = ?', [$id], '')
            : $type;

        if ($name === '') {
            $errors[] = 'The package needs a name.';
        }
        if ($price < 1) {
            $errors[] = 'Enter a price in SAR above zero.';
        }
        if ($days < 1) {
            $errors[] = 'Enter the number of days.';
        }
        // Validated against the journeys the agency actually sells. A package
        // saved before its type was renamed is allowed to keep its own name so
        // an unrelated edit does not move it.
        if ($type === '' || ($type !== $oldType && !in_array($type, Journeys::names(false), true))) {
            $errors[] = 'Choose which journey this package belongs to, or add that journey first.';
        }
        if ($slug === '') {
            $slug = $this->slugify($name);
        }
        $clash = scalar('SELECT COUNT(*) FROM packages WHERE slug = ? AND id <> ?', [$slug, $id], 0);
        if ($clash > 0) {
            $errors[] = 'Another package already has that web address. Add a word to the name.';
        }
        if ($errors) {
            return $errors;
        }

        $fields = [
            'slug' => $slug, 'trip_type' => $type, 'name' => $name,
            'cover_image' => post('cover_image'), 'price_sar' => $price,
            'days' => $days, 'stars' => max(1, min(5, $stars)),
            'description' => post('description'), 'route' => post('route'),
            'group_size' => max(1, int_post('group_size', 40)),
            'is_published' => post('is_published') === '1' ? 1 : 0,
            'is_featured' => post('is_featured') === '1' ? 1 : 0,
            'featured_label' => post('featured_label'),
            'sort_order' => int_post('sort_order', 99),
        ];

        if ($id > 0) {
            q(
                'UPDATE packages SET slug=?, trip_type=?, name=?, cover_image=?, price_sar=?, days=?, stars=?,
                        description=?, route=?, group_size=?, is_published=?, is_featured=?, featured_label=?,
                        sort_order=?, updated_at=? WHERE id=?',
                [...array_values($fields), now(), $id]
            );
            audit('package.update', 'packages', $id, $name);
        } else {
            q(
                'INSERT INTO packages (slug, trip_type, name, cover_image, price_sar, days, stars, description,
                    route, group_size, is_published, is_featured, featured_label, sort_order, created_at, updated_at)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [...array_values($fields), now(), now()]
            );
            $id = (int)db()->lastInsertId();
            audit('package.create', 'packages', $id, $name);
        }

        // Inclusions use a picture picker and a plain label in the editor. Keep
        // accepting the old text format for a form left open during an upgrade.
        $includeRows = [];
        $postedIcons = $_POST['include_icon'] ?? null;
        $postedLabels = $_POST['include_label'] ?? null;
        if (is_array($postedIcons) && is_array($postedLabels)) {
            $knownIcons = Icons::names();
            foreach (array_slice($postedLabels, 0, 30, true) as $index => $rawLabel) {
                if (!is_string($rawLabel)) { continue; }
                $label = trim($rawLabel);
                if ($label === '') { continue; }
                $rawIcon = $postedIcons[$index] ?? 'Check';
                $iconName = is_string($rawIcon) && in_array($rawIcon, $knownIcons, true) ? $rawIcon : 'Check';
                $includeRows[] = [$iconName, substr($label, 0, 80)];
            }
        } else {
            $lines = array_filter(array_map('trim', explode("\n", post('includes'))));
            foreach (array_values($lines) as $line) {
                [$iconName, $label] = array_pad(explode('|', $line, 2), 2, 'Check');
                $iconName = trim($iconName);
                $iconName = in_array($iconName, Icons::names(), true) ? $iconName : 'Check';
                $label = trim($label);
                if ($label !== '') { $includeRows[] = [$iconName, substr($label, 0, 80)]; }
            }
        }
        q('DELETE FROM package_includes WHERE package_id = ?', [$id]);
        foreach ($includeRows as $i => [$iconName, $label]) {
            q(
                'INSERT INTO package_includes (package_id, icon, label, sort_order) VALUES (?,?,?,?)',
                [$id, $iconName, $label, $i + 1]
            );
        }

        return [];
    }

    // ----------------------------------------------------------- departures

    /**
     * The kinds of journey on offer.
     *
     * This screen exists because the site used to know exactly two words, Hajj
     * and Umrah, in a dropdown and in a filter. An agency that starts selling a
     * Ziyarah tour or a Ramadan programme should not need a developer to type a
     * name, so the two are rows here like any other.
     */
    private function journeys(array $user): void
    {
        Users::requireAbility($user, 'packages.edit');

        if (is_post()) {
            csrf_check();
            $action = post('action');

            if ($action === 'delete') {
                $problem = Journeys::delete(int_post('id'));
                flash($problem ?? 'Journey removed.', $problem ? 'error' : 'ok');
                redirect('/admin/journeys');
            }

            // Save is used for both adding and renaming: the form is the same,
            // and a separate "new" screen for four fields is a step too many.
            $problem = Journeys::save(int_post('id'), $_POST);
            if ($problem !== null) {
                flash($problem, 'error');
            } else {
                audit('journey.save', 'journey_types', int_post('id'), post('name'));
                flash('Saved. It appears in the trip form and on the website straight away.');
            }
            redirect('/admin/journeys');
        }

        $types = Journeys::all();
        foreach ($types as &$type) {
            $type['used_by'] = Journeys::packageCount((string) $type['name']);
        }
        unset($type);

        View::admin('journeys', [
            'pageTitle' => 'Journeys',
            'user' => $user,
            'types' => $types,
        ]);
    }

    private function departures(array $user, int $packageId): void
    {
        Users::requireAbility($user, 'packages.view');
        // No package named: the office-wide board of every group leaving.
        if ($packageId === 0) {
            $filter = in_array(get('show'), ['upcoming', 'past', 'closed', 'all'], true) ? get('show') : 'upcoming';
            View::admin('departures-all', [
                'pageTitle' => 'Departures',
                'user' => $user,
                'filter' => $filter,
                'rows' => Packages::departuresForAdmin($filter),
            ]);
            return;
        }

        if (is_post()) {
            csrf_check();
            Users::requireAbility($user, 'departures.edit');
            $action = post('action');
            $redirectTo = 'admin/departures/' . $packageId;
            $returnMonth = get('month');
            if (preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $returnMonth)) {
                $redirectTo .= '?month=' . rawurlencode($returnMonth);
            }

            // Every date action is scoped to the package open on screen. A
            // copied or stale form must not edit another package's schedule.
            $dateActions = ['close', 'offline', 'delete', 'price', 'capacity'];
            $dateId = 0;
            $managedDate = null;
            if (in_array($action, $dateActions, true)) {
                $dateId = int_post('date_id');
                $managedDate = row('SELECT * FROM package_dates WHERE id = ? AND package_id = ?', [$dateId, $packageId]);
                if (!$managedDate) {
                    flash('That date is no longer in this package. Refresh the schedule and try again.', 'error');
                    redirect($redirectTo);
                }
            }

            if ($action === 'add') {
                $first = post('depart_date');
                $firstDate = \DateTimeImmutable::createFromFormat('!Y-m-d', $first);
                $validDate = $firstDate !== false
                    && $firstDate->format('Y-m-d') === $first
                    && $first >= gmdate('Y-m-d');
                $pkg = Packages::find($packageId);

                if (!$pkg || !$validDate) {
                    flash('Choose a real future departure date.', 'error');
                } else {
                    $seats = max(1, min(65535, int_post('seats_total', 24)));
                    $group = max(1, min(65535, int_post('group_size', (int)$pkg['group_size'])));
                    // One date or a small run. Repeated dates are separate rows,
                    // so a price or sales status can be changed independently.
                    $step = in_array(int_post('repeat', 1), [1, 7, 14, 30], true) ? int_post('repeat', 1) : 1;
                    $added = 0;
                    $skipped = 0;
                    for ($i = 0; $i < ($step === 1 ? 1 : 4); $i++) {
                        $date = $firstDate->modify('+' . ($i * $step) . ' days')->format('Y-m-d');
                        try {
                            q(
                                'INSERT INTO package_dates (package_id, depart_date, seats_total, seats_left, seats_held, group_size, is_open)
                                 VALUES (?,?,?,?,0,?,1)',
                                [$packageId, $date, $seats, $seats, $group]
                            );
                            audit('departure.add', 'package_dates', (int)db()->lastInsertId(), $date);
                            $added++;
                        } catch (\PDOException $e) {
                            $skipped++;
                        }
                    }
                    $message = $added . ' ' . ($added === 1 ? 'date' : 'dates') . ' added.';
                    if ($skipped > 0) {
                        $message .= ' ' . $skipped . ' already existed and ' . ($skipped === 1 ? 'was' : 'were') . ' skipped.';
                    }
                    flash($message, $added === 0 ? 'error' : 'ok');
                }
            }

            if ($action === 'close') {
                if ($managedDate['depart_date'] < gmdate('Y-m-d')) {
                    flash('That departure has passed, so its sales status cannot be changed.', 'error');
                } else {
                    q('UPDATE package_dates SET is_open = 1 - is_open WHERE id = ? AND package_id = ?', [$dateId, $packageId]);
                    audit('departure.toggle', 'package_dates', $dateId);
                    flash((int)$managedDate['is_open'] === 1 ? 'Sales closed for this date.' : 'Sales reopened for this date.');
                }
            }

            if ($action === 'offline') {
                // Seats sold by phone come out of the same remaining capacity.
                $seats = max(1, int_post('seats', 1));
                if ($managedDate['depart_date'] < gmdate('Y-m-d')) {
                    flash('That departure has already passed.', 'error');
                } elseif (Packages::takeOffSale($dateId, $seats)) {
                    audit('departure.offline_sale', 'package_dates', $dateId, (string)$seats . ' seats');
                    flash($seats . ' seat(s) marked sold by phone.');
                } else {
                    flash('There are not enough places left on that date.', 'error');
                }
            }

            if ($action === 'delete') {
                $linkedBookings = (int)scalar('SELECT COUNT(*) FROM enquiries WHERE package_date_id = ?', [$dateId], 0);
                if ($linkedBookings > 0) {
                    flash('This date has booking records attached. Close sales instead, so their travel details stay connected.', 'error');
                } else {
                    q('DELETE FROM package_dates WHERE id = ? AND package_id = ?', [$dateId, $packageId]);
                    audit('departure.delete', 'package_dates', $dateId);
                    flash('Departure date removed.');
                }
            }

            if ($action === 'price') {
                $override = int_post('price_override_sar');
                if ($override < 0 || $override > 4294967295) {
                    flash('Enter a price from 0 to 4,294,967,295 SAR.', 'error');
                } else {
                    q(
                        'UPDATE package_dates SET price_override_sar = ? WHERE id = ? AND package_id = ?',
                        [$override > 0 ? $override : null, $dateId, $packageId]
                    );
                    audit('departure.price', 'package_dates', $dateId, (string)$override);
                    flash($override > 0 ? 'Date price updated.' : 'This date will use the package price.');
                }
            }

            if ($action === 'capacity') {
                $newTotal = int_post('seats_total');
                $newGroup = int_post('group_size');
                $alreadyAllocated = max(0, (int)$managedDate['seats_total'] - (int)$managedDate['seats_left']);
                if ($newTotal < 1 || $newTotal > 65535 || $newGroup < 1 || $newGroup > 65535) {
                    flash('Enter a total and group size between 1 and 65,535.', 'error');
                } elseif ($newTotal < $alreadyAllocated) {
                    flash('The total cannot be lower than the ' . $alreadyAllocated . ' places already taken or held.', 'error');
                } else {
                    $newLeft = $newTotal - $alreadyAllocated;
                    q(
                        'UPDATE package_dates SET seats_total = ?, seats_left = ?, group_size = ? WHERE id = ? AND package_id = ?',
                        [$newTotal, $newLeft, $newGroup, $dateId, $packageId]
                    );
                    audit('departure.capacity', 'package_dates', $dateId, $newTotal . ' seats; group plan ' . $newGroup);
                    flash('Capacity updated. ' . $newLeft . ' places are now available.');
                }
            }

            redirect($redirectTo);
        }

        $package = Packages::find($packageId);
        if (!$package) {
            $this->notFound();
            return;
        }

        // Active booking parties are what the date board counts; all linked
        // records are also returned so a used date cannot be deleted and orphan
        // a customer's original travel selection.
        $dates = rows(
            'SELECT d.*,
                    (SELECT COUNT(*) FROM enquiries e
                      WHERE e.package_date_id = d.id AND e.kind = \'booking\'
                        AND e.status IN (\'new\', \'contacted\', \'booked\')) AS bookings,
                    (SELECT COUNT(*) FROM enquiries e
                      WHERE e.package_date_id = d.id AND e.kind = \'booking\') AS linked_bookings
               FROM package_dates d
              WHERE d.package_id = ?
              ORDER BY d.depart_date',
            [$packageId]
        );

        // The calendar opens on the current month, or the first future month
        // with a date if this package has nothing left in the current one.
        $returnMonth = get('month');
        $month = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $returnMonth) ? $returnMonth : '';
        if ($month === '') {
            $today = gmdate('Y-m');
            $future = array_filter($dates, fn($d) => $d['depart_date'] >= gmdate('Y-m-d'));
            $month = $future ? substr(array_values($future)[0]['depart_date'], 0, 7) : $today;
        }
        [$year, $mon] = array_map('intval', explode('-', $month));
        $calendar = Packages::monthGrid($year, $mon);
        $byDay = [];
        foreach ($dates as $date) {
            if (str_starts_with($date['depart_date'], sprintf('%04d-%02d', $year, $mon))) {
                $byDay[(int)substr($date['depart_date'], 8, 2)][] = $date;
            }
        }

        // The names and numbers the office needs for the traveller list.
        $passengers = [];
        foreach (rows(
            "SELECT e.id, e.reference, e.name, e.phone, e.status, e.party_json, e.package_date_id
               FROM enquiries e
              WHERE e.kind = 'booking' AND e.package_date_id IS NOT NULL
                AND e.status IN ('new', 'contacted', 'booked')
              ORDER BY e.name",
            []
        ) as $row) {
            $passengers[(int)$row['package_date_id']][] = $row;
        }

        View::admin('departures', [
            'pageTitle' => 'Departure schedule',
            'user' => $user,
            'package' => $package,
            'dates' => $dates,
            'calendar' => $calendar,
            'byDay' => $byDay,
            'prev' => gmdate('Y-m', (int)mktime(0, 0, 0, $mon - 1, 1, $year)),
            'next' => gmdate('Y-m', (int)mktime(0, 0, 0, $mon + 1, 1, $year)),
            'passengers' => $passengers,
        ]);
    }

    // ------------------------------------------------------------ enquiries

    private function enquiries(array $user): void
    {
        $status = get('status');
        // `owing` is a filter, not a stored status: the row is booked, it just
        // has not been paid for yet.
        $search = get('q');
        // `kind=booking` is the Bookings screen: the same list, narrowed to the
        // requests that are actual bookings rather than messages.
        $kind = get('kind');
        $kind = in_array($kind, ['booking', 'contact', 'custom'], true) ? $kind : '';
        $page = max(1, (int)(get('page') ?: 1));

        if (is_post()) {
            csrf_check();
            if (post('action') === 'export') {
                $this->exportCsv();
                return;
            }
            redirect('/admin/enquiries');
        }

        // The dock needs to know which inbox it is on; the layout cannot read
        // the view's own variables.
        \App\Support\View::share('inboxKind', $kind);

        View::admin('enquiries', [
            'pageTitle' => $kind === 'booking' ? 'Bookings' : ($kind === 'contact' ? 'Messages' : 'Everything'),
            'user' => $user,
            'result' => Enquiries::paginate($status, $search, $page, 25, $kind),
            'counts' => Enquiries::counts() + Enquiries::owingCounts(),
            'status' => $status,
            'search' => $search,
            'kind' => $kind,
        ]);
    }

    private function enquiry(array $user, int $id): void
    {
        $enquiry = Enquiries::find($id);
        if (!$enquiry) {
            $this->notFound();
            return;
        }

        if (is_post()) {
            csrf_check();
            $action = post('action');
            if ($action === 'status') {
                Enquiries::setStatus($id, post('status'));
                audit('enquiry.status', 'enquiries', $id, post('status'));
                flash('Status updated.');
            }
            if ($action === 'lock') {
                q('UPDATE enquiries SET locked_at = ?, locked_by = ?, lock_reason = ? WHERE id = ?',
                    [now(), (int)$user['id'], substr(trim(post('lock_reason')), 0, 200), $id]);
                audit('enquiry.lock', 'enquiries', $id, post('lock_reason'));
                flash('Locked. The customer\'s details can no longer be changed by accident.');
            }
            if ($action === 'unlock') {
                // Unlocking demands a reason: "why did we change what the
                // customer said?" is the question an audit has to answer.
                $reason = trim(post('reason'));
                // No mbstring on every host this runs on: count characters with
                // a regex rather than assume the extension is there.
                $reasonLength = preg_match_all('/./us', $reason);
                if ($reason === '' || $reasonLength < 4) {
                    flash('Say why you are unlocking it — that is what the record keeps.', 'error');
                    redirect('/admin/enquiry/' . $id);
                }
                q('UPDATE enquiries SET locked_at = NULL, locked_by = NULL, lock_reason = ?, unlocked_reason = ?, unlocked_at = ?, unlocked_by = ? WHERE id = ?',
                    [substr((string)$enquiry['lock_reason'], 0, 200), substr($reason, 0, 200), now(), (int)$user['id'], $id]);
                audit('enquiry.unlock', 'enquiries', $id, $reason);
                flash('Unlocked. Anything you change from now on is recorded against your name.');
            }
            if ($action === 'details') {
                if (!empty($enquiry['locked_at'])) {
                    flash('This booking is locked. Unlock it first, with a reason.', 'error');
                    redirect('/admin/enquiry/' . $id);
                }
                // A phone number typed by hand at the desk, or a name spelled
                // wrong by the customer. Correcting it here keeps the booking
                // and its seats intact, which deleting and re-entering would not.
                $name = trim(post('name'));
                $phone = trim(post('phone'));
                $email = trim(post('email'));
                if ($name !== '') {
                    $changes = [];
                    foreach (['name' => [substr($name, 0, 80), 80], 'phone' => [substr($phone, 0, 30), 30],
                              'email' => [substr($email, 0, 100), 100]] as $field => [$new, $len]) {
                        $old = (string)($enquiry[$field] ?? '');
                        if ($old !== $new) {
                            $changes[] = $field . ': "' . $old . '" → "' . $new . '"';
                        }
                    }
                    // The unlock was for this correction, not a standing
                    // permission: saving puts the padlock back on.
                    q('UPDATE enquiries SET name = ?, phone = ?, email = ?, locked_at = ?, locked_by = ?
                        WHERE id = ?',
                        [substr($name, 0, 80), substr($phone, 0, 30), substr($email, 0, 100),
                         now(), (int)$user['id'], $id]);
                    audit('enquiry.details', 'enquiries', $id, implode('; ', $changes) . ' (locked again)');
                    flash($changes ? 'Details updated: ' . implode(', ', array_map(
                        static fn($c) => explode(':', $c)[0], $changes)) . '.' : 'Nothing had changed.');
                } else {
                    flash('A booking needs a name.', 'error');
                }
            }
            if ($action === 'payment') {
                // Money is recorded against the booking, never by editing the
                // booking. The lock protects what the customer submitted; this
                // is the office's own record and stays open either way.
                $problem = Payments::record($id, $_POST, (int)$user['id']);
                if ($problem !== null) {
                    flash($problem, 'error');
                } else {
                    audit('enquiry.payment', 'enquiries', $id,
                        (string)preg_replace('/[^0-9.]/', '', post('amount')) . ' LKR ' . post('method'));
                    flash('Payment recorded. The confirmation letter now shows it.');
                }
            }
            if ($action === 'payment_delete') {
                $payment = Payments::find((int)post('payment_id'), $id);
                if ($payment) {
                    Payments::delete((int)$payment['id'], $id);
                    audit('enquiry.payment_delete', 'enquiries', $id,
                        $payment['amount_lkr'] . ' LKR received ' . $payment['received_on']);
                    flash('That receipt was removed. The correction is in the history.');
                }
            }
            if ($action === 'notes') {
                Enquiries::setAdminNotes($id, post('admin_notes'));
                audit('enquiry.notes', 'enquiries', $id);
                flash('Notes saved.');
            }
            if ($action === 'release') {
                $party = json_decode($enquiry['party_json'] ?: '{}', true) ?: [];
                $seats = \App\Support\Money::partySize($party);
                if ($seats > 0 && $enquiry['package_date_id']) {
                    Packages::releaseSeats((int)$enquiry['package_date_id'], $seats);
                    Enquiries::setStatus($id, 'lost');
                    audit('enquiry.release_seats', 'enquiries', $id, (string)$seats);
                    flash('Seats released back into circulation.');
                }
            }
            if ($action === 'delete') {
                $party = json_decode($enquiry['party_json'] ?: '{}', true) ?: [];
                $seats = \App\Support\Money::partySize($party);
                if ($seats > 0 && $enquiry['package_date_id'] && $enquiry['status'] === 'new') {
                    Packages::releaseSeats((int)$enquiry['package_date_id'], $seats);
                }
                q('DELETE FROM enquiries WHERE id = ?', [$id]);
                audit('enquiry.delete', 'enquiries', $id, $enquiry['reference']);
                flash('Enquiry deleted.');
                redirect('/admin/enquiries');
            }
            redirect('/admin/enquiry/' . $id);
        }

        View::admin('enquiry', [
            // What the customer themselves submitted is locked: the office may
            // change how a booking is *handled*, never what the customer asked
            // for, unless they deliberately unlock it with a reason.
            'locked' => !empty($enquiry['locked_at']),
            'pageTitle' => (string)($enquiry['name'] ?: $enquiry['reference']),
            'user' => $user,
            'enquiry' => $enquiry,
            'party' => json_decode($enquiry['party_json'] ?: '{}', true) ?: [],
            'date' => $enquiry['package_date_id'] ? Packages::date((int)$enquiry['package_date_id']) : null,
            'payments' => Payments::forEnquiry($id),
            'paid' => Payments::totalFor($id),
            'paymentMethods' => Payments::METHODS,
        ]);
    }

    /**
     * Take a booking at the office, or confirm a website request.
     *
     * One screen, the same pricing as the public form. `$id` is the enquiry
     * being confirmed, when the office arrived here from a pending request.
     */
    private function bookingNew(array $user, int $id): void
    {
        $from = $id > 0 ? Enquiries::find($id) : null;
        $errors = [];
        $old = [];

        if (is_post()) {
            csrf_check();
            $old = $_POST;
            $old['party'] = [
                'adults' => int_post('adults'),
                'children' => int_post('children'),
                'infants' => int_post('infants'),
            ];
            $result = Enquiries::createDeskBooking([
                'enquiry_id' => int_post('enquiry_id'),
                'package_id' => int_post('package_id'),
                'package_date_id' => int_post('package_date_id'),
                'party' => $old['party'],
                'tier' => post('tier'),
                'room' => post('room'),
                'payment' => post('payment'),
                'name' => post('name'),
                'phone' => post('phone'),
                'email' => post('email'),
                'notes' => post('notes'),
                'admin_notes' => post('admin_notes'),
                'status' => post('status', 'booked'),
            ]);
            if ($result['ok']) {
                audit('booking.desk', 'enquiries', (int)$result['enquiryId'], $result['reference']);
                flash('Booking ' . $result['reference'] . ' saved for ' . \App\Support\Money::format((int)$result['total']) . '.');
                redirect('/admin/enquiry/' . (int)$result['enquiryId']);
            }
            $errors[] = $result['error'];
        }

        // Every open date with places, soonest first, so the second select can
        // be narrowed by the first one.
        View::admin('booking-new', [
            'pageTitle' => $id > 0 ? 'Confirming ' . ($from['name'] ?? $from['reference'] ?? 'a request') : 'Take a booking',
            'user' => $user,
            'packages' => Packages::all(),
            'tiers' => Packages::tiers(),
            'rooms' => Packages::rooms(),
            'payments' => Packages::payments(),
            'dates' => rows(
                'SELECT d.*, p.name FROM package_dates d JOIN packages p ON p.id = d.package_id
                  WHERE d.is_open = 1 AND d.seats_left > 0 AND d.depart_date >= ?
                  ORDER BY d.depart_date',
                [gmdate('Y-m-d')]
            ),
            'from' => $from ?? [],
            'errors' => $errors,
            'old' => $old ?: ($from ? [
                'package_id' => (int)$from['package_id'],
                'package_date_id' => (int)$from['package_date_id'],
                'party' => json_decode($from['party_json'] ?: '{}', true) ?: ['adults' => 2, 'children' => 0, 'infants' => 0],
                'tier' => $from['tier'],
                'room' => $from['room'],
                'payment' => $from['payment'],
                'name' => $from['name'],
                'phone' => $from['phone'],
                'email' => $from['email'],
                'notes' => $from['notes'],
                'admin_notes' => $from['admin_notes'],
                'status' => 'booked',
            ] : []),
        ]);
    }

    /**
     * One departure as a sheet for the guide.
     *
     * Deliberately outside the admin shell: it is a document, not a screen, and
     * it is meant to come out of a printer or a PDF with no navigation on it.
     */
    private function departurePrint(array $user, int $packageId, int $dateId, bool $print): void
    {
        Users::requireAbility($user, 'bookings.view');
        $package = Packages::find($packageId);
        $date = Packages::date($dateId);
        if (!$package || !$date || (int)$date['package_id'] !== (int)$packageId) {
            $this->notFound();
            return;
        }

        $rows = rows(
            "SELECT id, reference, name, phone, party_json, room, status, notes, admin_notes
               FROM enquiries
              WHERE package_date_id = ? AND kind = 'booking' AND status IN ('new', 'contacted', 'booked')
              ORDER BY name",
            [$dateId]
        );
        $travellers = 0;
        foreach ($rows as $row) {
            $travellers += \App\Support\Money::partySize(json_decode((string)($row['party_json'] ?: '{}'), true) ?: []);
        }

        header('Content-Type: text/html; charset=utf-8');
        echo View::render('admin/departure-print', [
            'package' => $package,
            'date' => $date,
            'rows' => $rows,
            'travellers' => $travellers,
        ]);
        end_response();
    }

    /**
     * Every photo, with a size and pixel dimensions that are actually true.
     *
     * Older installs (and the demo seed, which cannot know how big a file is on
     * this host) had no size recorded, so the screen showed "0 B" beside every
     * picture. Measure from the file and store it the first time we look.
     */
    private function mediaWithSizes(): array
    {
        $rows = rows('SELECT * FROM media ORDER BY sort_order, id');
        foreach ($rows as $i => $row) {
            if ((int)$row['bytes'] > 0 && (int)$row['width'] > 0) {
                continue;
            }
            $file = nah_path('public/' . $row['file_path']);
            if (!is_file($file)) {
                continue;
            }
            $size = (int)filesize($file);
            [$width, $height] = \App\Support\Photo::dimensions($file);
            q('UPDATE media SET bytes = ?, width = ?, height = ? WHERE id = ?',
                [$size, (int)$width, (int)$height, (int)$row['id']]);
            $rows[$i]['bytes'] = $size;
            $rows[$i]['width'] = (int)$width;
            $rows[$i]['height'] = (int)$height;
        }
        return $rows;
    }

    /**
     * A letter of confirmation for one booking.
     *
     * Outside the admin shell on purpose: it is the customer's document, and it
     * has to print on one sheet and survive being saved as a PDF.
     */
    private function confirmation(array $user, int $id): void
    {
        Users::requireAbility($user, 'bookings.view');
        $enquiry = Enquiries::find($id);
        if (!$enquiry) {
            $this->notFound();
            return;
        }
        $package = $enquiry['package_id'] ? Packages::find((int)$enquiry['package_id']) : null;
        $date = $enquiry['package_date_id'] ? Packages::date((int)$enquiry['package_date_id']) : null;

        header('Content-Type: text/html; charset=utf-8');
        echo View::render('admin/enquiry-confirmation', [
            'enquiry' => $enquiry,
            'package' => $package ?: [],
            'date' => $date ?: [],
            'party' => json_decode((string)($enquiry['party_json'] ?: '{}'), true) ?: [],
            'paid' => Payments::totalFor((int)$enquiry['id']),
            'company' => (string)setting('company_name', 'Nur Al-Haram'),
            'offices' => [
                'address' => (string)setting('address', ''),
                'phone' => (string)setting('phone', ''),
                'email' => (string)setting('email', ''),
                'licence' => (string)setting('licence', ''),
            ],
        ]);
        end_response();
    }

    private function exportCsv(): void
    {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="enquiries-' . gmdate('Y-m-d') . '.csv"');
        $out = fopen('php://output', 'w');
        // Columns a person would recognise, not the column names: a spreadsheet
        // the office opens should read like a list of people, and "2 adults,
        // 1 child" is more use than the JSON it is stored as.
        fputcsv($out, ['Booking number', 'What it is', 'Status', 'Name', 'Phone', 'Email',
            'Package', 'Departure', 'Travellers', 'Service', 'Room', 'Paying by',
            'Total (LKR)', 'Total (SAR)', 'Their notes', 'Received (UTC)'], ',', '"', '\\');
        foreach (Enquiries::exportRows() as $row) {
            $party = json_decode((string)($row['party_json'] ?: '{}'), true) ?: [];
            fputcsv($out, [
                $row['reference'],
                ['booking' => 'Booking', 'contact' => 'Message', 'custom' => 'Custom trip'][$row['kind']] ?? $row['kind'],
                status_label((string)$row['status']),
                $row['name'], $row['phone'], $row['email'],
                $row['package'],
                $row['depart_date'] ? date('j M Y', strtotime($row['depart_date'])) : '',
                $party ? party_words($party) : '',
                $row['tier'], $row['room'], $row['payment'],
                $row['total_lkr'], $row['total_sar'], $row['notes'], $row['created_at'],
            ], ',', '"', '\\');
        }
        fclose($out);
        end_response();
    }

    // --------------------------------------------------------------- content

    private function content(array $user, string $section): void
    {
        if (is_post()) {
            csrf_check();
            $this->saveContentSection(post('section', $section));
            redirect('/admin/content' . ($section !== '' ? '/' . $section : ''));
        }

        View::admin('content', [
            'pageTitle' => 'Website words',
            'user' => $user,
            'section' => $section,
            'pages' => Content::pages(),
            'faqs' => Content::faqs(false),
            'benefits' => Content::benefits(),
            'credentials' => Content::credentials(),
            'reasons' => Content::reasons(),
            'howSteps' => Content::howSteps(),
            'reviews' => Content::reviews(false),
            'policySections' => rows('SELECT * FROM policy_sections ORDER BY policy, sort_order'),
            'hotelPackages' => $section === 'hotels' ? $this->hotelsByPackage() : [],
        ]);
    }

    /**
     * Every package with its hotel rows, for the hotels screen.
     *
     * Hotels are per package — "Makkah: Hilton, 200m from the Haram" — so they
     * are edited inside the package rather than in one global list.
     */
    private function hotelsByPackage(): array
    {
        $out = [];
        foreach (Packages::all(true) as $package) {
            $out[] = $package + ['hotels' => Packages::hotels((int)$package['id'])];
        }
        return $out;
    }

    /** Keep website symbols inside the set the editor can preview. */
    private function iconFromPost(string $fallback = 'Check'): string
    {
        $candidate = post('icon', $fallback);
        return in_array($candidate, Icons::names(), true) ? $candidate : $fallback;
    }

    private function saveContentSection(string $section): void
    {
        $action = post('row_action');
        $id = int_post('id');

        // ---- pages
        if ($section === 'pages') {
            if ($action === 'save') {
                q(
                    'UPDATE pages SET title=?, intro=?, meta_title=?, meta_description=?, is_published=?, updated_at=? WHERE id=?',
                    [post('title'), post('intro'), post('meta_title'), post('meta_description'),
                     post('is_published') === '1' ? 1 : 0, now(), $id]
                );
                audit('page.update', 'pages', $id, post('title'));
                flash('Page saved.');
            }
            return;
        }

        if ($section === 'hotels') {
            if ($action === 'save') {
                q('UPDATE package_hotels SET city=?, name=?, stars=?, distance_note=?, sort_order=? WHERE id=?',
                  [post('city', 'Makkah'), post('name'), max(1, min(5, int_post('stars', 4))),
                   post('distance_note'), int_post('sort_order'), $id]);
                flash('Hotel saved.');
            }
            if ($action === 'create') {
                q('INSERT INTO package_hotels (package_id, city, name, stars, distance_note, sort_order) VALUES (?,?,?,?,?,?)',
                  [int_post('package_id'), post('city', 'Makkah'), post('name'),
                   max(1, min(5, int_post('stars', 4))), post('distance_note'), int_post('sort_order', 99)]);
                flash('Hotel added.');
            }
            if ($action === 'delete') {
                q('DELETE FROM package_hotels WHERE id = ?', [$id]);
                flash('Hotel removed.');
            }
            return;
        }

        // ---- promises ("what we guarantee"), reasons, the how-it-works steps
        // ---- and the hotel rows on each package: all render on the site, so
        // ---- all need a screen here.
        if ($section === 'promises') {
            if ($action === 'save') {
                q('UPDATE credentials SET icon=?, title=?, detail=?, sort_order=? WHERE id=?',
                  [$this->iconFromPost('ShieldCheck'), post('title'), post('detail'), int_post('sort_order'), $id]);
                audit('promise.update', 'credentials', $id, post('title'));
                flash('Saved.');
            }
            if ($action === 'create') {
                q('INSERT INTO credentials (icon, title, detail, sort_order) VALUES (?,?,?,?)',
                  [$this->iconFromPost('ShieldCheck'), post('title'), post('detail'), int_post('sort_order', 99)]);
                audit('promise.create', 'credentials', (int)db()->lastInsertId());
                flash('Added.');
            }
            if ($action === 'delete') {
                q('DELETE FROM credentials WHERE id = ?', [$id]);
                flash('Removed.');
            }
            return;
        }

        if ($section === 'reasons') {
            if ($action === 'save') {
                q('UPDATE reasons SET icon=?, label=?, sort_order=? WHERE id=?',
                  [$this->iconFromPost('Check'), post('label'), int_post('sort_order'), $id]);
                flash('Saved.');
            }
            if ($action === 'create') {
                q('INSERT INTO reasons (icon, label, sort_order) VALUES (?,?,?)',
                  [$this->iconFromPost('Check'), post('label'), int_post('sort_order', 99)]);
                flash('Added.');
            }
            if ($action === 'delete') {
                q('DELETE FROM reasons WHERE id = ?', [$id]);
                flash('Removed.');
            }
            return;
        }

        if ($section === 'steps') {
            if ($action === 'save') {
                q('UPDATE how_steps SET icon=?, title=?, body=?, sort_order=? WHERE id=?',
                  [$this->iconFromPost('Plane'), post('title'), post('body'), int_post('sort_order'), $id]);
                flash('Saved.');
            }
            if ($action === 'create') {
                q('INSERT INTO how_steps (icon, title, body, sort_order) VALUES (?,?,?,?)',
                  [$this->iconFromPost('Plane'), post('title'), post('body'), int_post('sort_order', 99)]);
                flash('Added.');
            }
            if ($action === 'delete') {
                q('DELETE FROM how_steps WHERE id = ?', [$id]);
                flash('Removed.');
            }
            return;
        }

        // ---- faqs
        if ($section === 'faqs') {
            if ($action === 'save') {
                q('UPDATE faqs SET question=?, answer=?, show_on_home=?, is_published=?, sort_order=? WHERE id=?',
                  [post('question'), post('answer'), post('show_on_home') === '1' ? 1 : 0,
                   post('is_published') === '1' ? 1 : 0, int_post('sort_order'), $id]);
                audit('faq.update', 'faqs', $id);
                flash('FAQ saved.');
            }
            if ($action === 'create') {
                q('INSERT INTO faqs (question, answer, show_on_home, is_published, sort_order) VALUES (?,?,0,1,?)',
                  [post('question'), post('answer'), int_post('sort_order', 99)]);
                audit('faq.create', 'faqs', (int)db()->lastInsertId());
                flash('FAQ added.');
            }
            if ($action === 'delete') {
                q('DELETE FROM faqs WHERE id = ?', [$id]);
                audit('faq.delete', 'faqs', $id);
                flash('FAQ deleted.');
            }
            return;
        }

        // ---- benefits
        if ($section === 'benefits') {
            if ($action === 'save') {
                q('UPDATE benefits SET icon=?, title=?, body=?, sort_order=? WHERE id=?',
                  [$this->iconFromPost('BadgeCheck'), post('title'), post('body'), int_post('sort_order'), $id]);
                audit('benefit.update', 'benefits', $id);
                flash('Saved.');
            }
            if ($action === 'create') {
                q('INSERT INTO benefits (icon, title, body, sort_order) VALUES (?,?,?,?)',
                  [$this->iconFromPost('BadgeCheck'), post('title'), post('body'), int_post('sort_order', 99)]);
                flash('Added.');
            }
            if ($action === 'delete') {
                q('DELETE FROM benefits WHERE id = ?', [$id]);
                flash('Deleted.');
            }
            return;
        }

        // ---- reviews
        if ($section === 'reviews') {
            if ($action === 'save') {
                q('UPDATE reviews SET author=?, location=?, quote=?, stars=?, is_published=?, sort_order=? WHERE id=?',
                  [post('author'), post('location'), post('quote'), max(1, min(5, int_post('stars', 5))),
                   post('is_published') === '1' ? 1 : 0, int_post('sort_order'), $id]);
                flash('Review saved.');
            }
            if ($action === 'create') {
                q('INSERT INTO reviews (author, location, quote, stars, is_published, sort_order) VALUES (?,?,?,?,1,?)',
                  [post('author'), post('location'), post('quote'), 5, int_post('sort_order', 99)]);
                flash('Review added.');
            }
            if ($action === 'delete') {
                q('DELETE FROM reviews WHERE id = ?', [$id]);
                flash('Review deleted.');
            }
            return;
        }

        // ---- policies
        if ($section === 'policies') {
            if ($action === 'save') {
                q('UPDATE policy_sections SET title=?, body=?, sort_order=? WHERE id=?',
                  [post('title'), post('body'), int_post('sort_order'), $id]);
                flash('Section saved.');
            }
            if ($action === 'create') {
                q('INSERT INTO policy_sections (policy, title, body, sort_order) VALUES (?,?,?,?)',
                  [post('policy', 'terms'), post('title'), post('body'), int_post('sort_order', 99)]);
                flash('Section added.');
            }
            if ($action === 'delete') {
                q('DELETE FROM policy_sections WHERE id = ?', [$id]);
                flash('Section deleted.');
            }
        }
    }

    // -------------------------------------------------------------- settings

    /**
     * Settings, one destination at a time.
     *
     * Ninety settings on a single page is the single most intimidating screen in
     * the back office. The records themselves are unchanged; what changed is
     * that somebody opens "Contact details" or "Booking rules" instead of
     * scrolling a wall of fields. A save on any destination still saves only
     * the fields that destination put on screen.
     */
    private function settings(array $user, string $area = ''): void
    {
        Users::requireAbility($user, 'settings.edit');
        $areas = self::settingsAreas();
        $area = isset($areas[$area]) ? $area : 'contact';

        if (is_post()) {
            csrf_check();
            $saved = 0;
            foreach ($_POST as $key => $value) {
                if (!str_starts_with($key, 'set_') || !is_string($value)) {
                    continue;
                }
                $settingKey = substr($key, 4);
                // A photo is chosen by its identity, never typed in: an unknown
                // one would leave the page with a broken image and no way back.
                if (Settings::inputType($settingKey) === 'photo'
                    && !Media::find($value)) {
                    continue;
                }
                q('UPDATE settings SET value = ? WHERE `key` = ?', [$value, $settingKey]);
                $saved++;
            }
            Settings::forget();
            audit('settings.update', 'settings', null, $saved . ' values');
            flash($saved . ' setting(s) saved.');
            redirect('/admin/settings/' . $area);
        }

        // Keep only the settings that belong to the open destination, in the
        // order the destination lists them.
        $all = Settings::grouped();
        $wanted = [];
        foreach ($areas[$area]['keys'] as $key) {
            $wanted[$key] = true;
        }
        $shown = [];
        foreach ($all as $group => $items) {
            foreach ($items as $item) {
                if (isset($wanted[$item['key']])) {
                    $shown[$group][] = $item;
                    unset($wanted[$item['key']]);
                }
            }
        }

        View::admin('settings', [
            'pageTitle' => $areas[$area]['label'],
            'user' => $user,
            'grouped' => $shown,
            'area' => $area,
            'areas' => $areas,
            // Settings whose key was never seeded would silently vanish from
            // every destination. List them here rather than losing them.
            'orphans' => array_keys($wanted),
        ]);
    }

    /**
     * Where each setting lives.
     *
     * Written as data so the tab strip and the filter cannot disagree. A key
     * that belongs nowhere is reported on screen instead of disappearing.
     */
    public static function settingsAreas(): array
    {
        return [
            'contact' => [
                'label' => 'Contact details',
                'why' => 'What a customer sees when they want to ring, write or visit you.',
                'icon' => 'MapPin',
                'keys' => ['company_name', 'company_tagline', 'motto', 'phone', 'phone_e164', 'whatsapp',
                           'email', 'office', 'address', 'makkah_office', 'hours', 'reply_time',
                           'licence', 'since', 'map_url', 'contact_lead', 'footer_copy', 'gateways'],
            ],
            'alerts' => [
                'label' => 'Booking alerts',
                'why' => 'Where a new booking is announced, so you can ring the customer back.',
                'icon' => 'PhoneCall',
                'keys' => ['notify_sms_to', 'notify_whatsapp_to', 'notify_email',
                           'sms_gateway', 'sms_api_key', 'sms_sender', 'cron_key'],
            ],
            'pricing' => [
                'label' => 'Prices and rules',
                'why' => 'The exchange rate, how long seats are held, how far ahead people may book.',
                'icon' => 'BadgeDollarSign',
                'keys' => ['rate_lkr', 'currency_label', 'lead_days', 'hold_hours', 'max_party', 'terms_url'],
            ],
            'home' => [
                'label' => 'The home screen',
                'why' => 'The big headline and the words beside each photograph.',
                'icon' => 'House',
                'keys' => ['hero_photo', 'next_departure_label', 'packages_lede', 'screen_title', 'hero_title_1', 'hero_title_2', 'hero_sub_1', 'hero_sub_2',
                           'hero_sub_3', 'hero_count', 'hero_count_label', 'group_strip_title',
                           'group_strip_body', 'featured_title', 'featured_intro', 'group_cta_title',
                           'group_cta_body', 'why_title', 'experience_title', 'experience_title_2',
                           'experience_body', 'experience_cta', 'gallery_title', 'gallery_intro',
                           'finale_title', 'finale_title_2', 'finale_body', 'dock_label', 'cta_label'],
            ],
            'pages' => [
                'label' => 'Other pages',
                'why' => 'The opening words on About, the gallery note, the splash screen.',
                'icon' => 'PencilLine',
                'keys' => ['about_lede', 'about_body_1', 'about_body_2', 'about_photo', 'about_photo_alt',
                           'stat_groups', 'stat_groups_label', 'stat_pilgrims', 'stat_pilgrims_label',
                           'stat_rating', 'stat_rating_label', 'gallery_note', 'splash_photo', 'title_1', 'title_2',
                           'sub_1', 'sub_2', 'opening_message', 'question_stage',
                           'question_stage_1', 'question_stage_2', 'question_stage_3',
                           'question_group', 'question_group_1', 'question_group_2', 'question_group_3'],
            ],
            'look' => [
                'label' => 'Search results',
                'why' => 'The title and sentence Google shows when somebody finds you.',
                'icon' => 'Globe',
                'keys' => ['default_title', 'default_description'],
            ],
        ];
    }

    // ----------------------------------------------------------------- media

    private function media(array $user): void
    {
        if (is_post()) {
            Users::requireAbility($user, 'photos.edit');
            csrf_check();
            $action = post('action');

            if ($action === 'upload') {
                $result = $this->handleUpload();
                if ($result['ok']) {
                    flash('Photo uploaded. ' . ($result['note'] ?? ''));
                    audit('media.upload', 'media', $result['id'], $result['slug']);
                } else {
                    flash($result['error'], 'error');
                }
            }
            if ($action === 'save') {
                q('UPDATE media SET alt=?, caption=?, category=?, thumb_path=?, sort_order=? WHERE id=?',
                  [post('alt'), post('caption'), post('category'), post('thumb_path'),
                   int_post('sort_order'), int_post('id')]);
                Media::forget();
                flash('Photo saved.');
            }
            if ($action === 'delete') {
                $row = row('SELECT * FROM media WHERE id = ?', [int_post('id')]);
                $inUse = $row ? rows('SELECT name FROM packages WHERE cover_image = ?', [$row['slug']]) : [];
                if ($inUse) {
                    flash('That photo is still the cover of ' . implode(', ', array_column($inUse, 'name'))
                        . '. Change that package first.', 'error');
                    redirect('/admin/media');
                }
                if ($row && str_starts_with($row['file_path'], 'uploads/')) {
                    @unlink(nah_path('public/' . $row['file_path']));
                }
                q('DELETE FROM media WHERE id = ?', [int_post('id')]);
                Media::forget();
                flash('Photo removed.');
            }
            redirect('/admin/media');
        }

        View::admin('media', [
            'pageTitle' => 'Photos',
            'user' => $user,
            'media' => $this->mediaWithSizes(),
            'categories' => Content::galleryCategories(),
            'uploadMax' => (string)ini_get('upload_max_filesize'),
        ]);
    }

    /**
     * Take an uploaded photograph and turn it into WebP.
     *
     * Everything the office has — a phone photo, a scan, a PNG off a designer —
     * goes through App\Support\Photo and comes out as two WebP files. Returns
     * what happened so the screen can say so, including how much smaller it got.
     *
     * @return array{ok:bool, id?:int, slug?:string, bytes?:int, saved?:string, error?:string, note?:string}
     */
    private function handleUpload(): array
    {
        if (empty($_FILES['photo']) || ($_FILES['photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            $why = match ($_FILES['photo']['error'] ?? UPLOAD_ERR_NO_FILE) {
                UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'That file is larger than the server accepts (' . ini_get('upload_max_filesize') . ').',
                UPLOAD_ERR_NO_FILE => 'No file arrived.',
                default => 'The upload did not complete. Try again.',
            };
            return ['ok' => false, 'error' => $why];
        }

        $file = $_FILES['photo'];
        $max = (int)(config('upload_max_bytes') ?: 16777216);
        if ($file['size'] > $max) {
            return ['ok' => false, 'error' => 'That image is larger than ' . Photo::human($max) . '.'];
        }

        // Validate by CONTENT, never by the filename or the client's MIME type.
        $info = @getimagesize($file['tmp_name']);
        if ($info === false) {
            return ['ok' => false, 'error' => 'That file is not an image. Use a JPEG, PNG, GIF, WebP or HEIC photo.'];
        }

        $slug = $this->slugify(post('slug') !== '' ? post('slug') : pathinfo($file['name'], PATHINFO_FILENAME));
        $base = $slug;
        $n = 2;
        while (scalar('SELECT COUNT(*) FROM media WHERE slug = ?', [$slug], 0) > 0) {
            $slug = $base . '-' . $n++;
        }

        $dir = nah_path('public/uploads');
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }

        // Preferred path: convert straight to WebP and never keep the original.
        $note = '';
        $result = Photo::toWebp($file['tmp_name'], $dir, $slug);

        if ($result['ok']) {
            $filePath = 'uploads/' . $result['file'];
            $thumbPath = $result['thumb'] !== '' ? 'uploads/' . $result['thumb'] : '';
            $width = $result['width'];
            $height = $result['height'];
            $bytes = $result['bytes'];
            $saved = $result['original_bytes'] - $result['bytes'];
            if ($saved > 0) {
                $note = 'Converted to WebP: ' . Photo::human($result['original_bytes']) . ' → '
                      . Photo::human($result['bytes']) . ' (' . round(100 * $saved / max(1, $result['original_bytes'])) . '% smaller).';
            } else {
                $note = 'Converted to WebP (' . Photo::human($result['bytes']) . ').';
            }
        } else {
            // The host has no GD, or the file defeated it. Keep the original so
            // the office still gets its photograph, and say so plainly.
            $ext = match ($info[2]) {
                IMAGETYPE_JPEG => 'jpg',
                IMAGETYPE_PNG => 'png',
                IMAGETYPE_WEBP => 'webp',
                IMAGETYPE_GIF => 'gif',
                default => null,
            };
            if ($ext === null) {
                return ['ok' => false, 'error' => 'Use a JPEG, PNG, GIF or WebP image.'];
            }
            $filename = $slug . '.' . $ext;
            $target = $dir . '/' . $filename;
            $moved = move_uploaded_file($file['tmp_name'], $target);
            if (!$moved && !is_uploaded_file($file['tmp_name']) && is_file($file['tmp_name'])) {
                $moved = @copy($file['tmp_name'], $target);
            }
            if (!$moved) {
                return ['ok' => false, 'error' => 'Could not save the file. Check that uploads/ is writable.'];
            }
            $filePath = 'uploads/' . $filename;
            $thumbPath = '';
            $width = (int)$info[0];
            $height = (int)$info[1];
            $bytes = (int)$file['size'];
            $note = $result['error'];
        }

        q(
            'INSERT INTO media (slug, file_path, thumb_path, alt, category, caption, width, height, bytes, sort_order, created_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?)',
            [
                $slug, $filePath, $thumbPath,
                post('alt'), post('category', 'Makkah'), post('caption'),
                $width, $height, $bytes,
                (int)scalar('SELECT COALESCE(MAX(sort_order),0) + 1 FROM media', [], 1),
                now(),
            ]
        );
        Media::forget();

        return ['ok' => true, 'id' => (int)db()->lastInsertId(), 'slug' => $slug, 'bytes' => $bytes, 'note' => $note];
    }

    // ----------------------------------------------------------------- users

    private function users(array $user): void
    {
        Users::requireAbility($user, 'users.edit');
        if (is_post()) {
            csrf_check();
            $action = post('action');
            try {
                if ($action === 'create') {
                    $id = Users::create(post('email'), (string)($_POST['password'] ?? ''), post('name'), post('role', 'admin'));
                    audit('user.create', 'users', $id, post('email'));
                    flash('Account created.');
                }
                if ($action === 'password') {
                    Users::changePassword(int_post('id'), (string)($_POST['password'] ?? ''));
                    audit('user.password', 'users', int_post('id'));
                    flash('Password changed.');
                }
                if ($action === 'toggle') {
                    q('UPDATE users SET is_active = 1 - is_active WHERE id = ? AND id <> ?', [int_post('id'), $user['id']]);
                    flash('Account updated.');
                }
            } catch (\InvalidArgumentException $e) {
                flash($e->getMessage(), 'error');
            }
            redirect('/admin/users');
        }

        View::admin('users', [
            'pageTitle' => 'Staff',
            'user' => $user,
            'users' => Users::all(),
        ]);
    }

    // ----------------------------------------------------------------- audit

    private function audit(array $user): void
    {
        View::admin('audit', [
            'pageTitle' => 'Activity',
            'user' => $user,
            'entries' => rows(
                'SELECT a.*, u.email FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
                  ORDER BY a.created_at DESC, a.id DESC LIMIT 200'
            ),
        ]);
    }

    private function notFound(): void
    {
        http_response_code(404);
        View::admin('not-found', ['pageTitle' => 'Not found', 'user' => Users::current()]);
    }

    private function slugify(string $value): string
    {
        $value = strtolower(trim($value));
        $value = preg_replace('/[^a-z0-9]+/', '-', $value) ?? '';
        return trim($value, '-') ?: 'item';
    }
}
