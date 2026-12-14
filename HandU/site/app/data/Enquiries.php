<?php
/**
 * Enquiries: the requests the site exists to collect.
 *
 * A submitted booking does three things in one transaction: claims seats,
 * writes the enquiry, and records the price with the rate used at the time.
 * If any part fails nothing is kept, so a seat is never taken without a record.
 */

declare(strict_types=1);

namespace App\Data;

use App\Support\Money;

final class Enquiries
{
    /** Reference numbers look like NAH-7F3K2Q9D: unambiguous when read aloud. */
    private const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

    public static function newReference(): string
    {
        do {
            $suffix = '';
            for ($i = 0; $i < 8; $i++) {
                $suffix .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
            }
            $reference = 'NAH-' . $suffix;
            $exists = scalar('SELECT COUNT(*) FROM enquiries WHERE reference = ?', [$reference], 0);
        } while ((int)$exists > 0);

        return $reference;
    }

    /**
     * Persist a booking request, claiming seats atomically.
     *
     * @return array{ok:bool, reference?:string, error?:string, enquiryId?:int}
     */
    public static function createBooking(array $input): array
    {
        $package = Packages::find((int)($input['package_id'] ?? 0));
        if (!$package) {
            return ['ok' => false, 'error' => 'Select a valid package.'];
        }

        $date = Packages::date((int)($input['package_date_id'] ?? 0));
        if (!$date || (int)$date['package_id'] !== (int)$package['id']) {
            return ['ok' => false, 'error' => 'This departure is no longer available. Please choose another date.'];
        }
        if ((int)$date['is_open'] !== 1) {
            return ['ok' => false, 'error' => 'This departure has been closed. Please choose another date.'];
        }

        $party = [
            'adults'   => max(0, (int)($input['party']['adults'] ?? 0)),
            'children' => max(0, (int)($input['party']['children'] ?? 0)),
            'infants'  => max(0, (int)($input['party']['infants'] ?? 0)),
        ];
        $seats = Money::partySize($party);

        if ($party['adults'] < 1) {
            return ['ok' => false, 'error' => 'Please check your traveller details.'];
        }
        if ($party['infants'] > $party['adults']) {
            return ['ok' => false, 'error' => 'Please check your traveller details.'];
        }
        $maxParty = \App\Support\Settings::int('max_party', 100);
        if ($seats > $maxParty) {
            return ['ok' => false, 'error' => 'For groups over ' . $maxParty . ', please contact the office.'];
        }

        // Tier, room and payment must exist — never trust the posted strings.
        $tierName = (string)($input['tier'] ?? '');
        $tiers = array_column(Packages::tiers(), null, 'name');
        if (!isset($tiers[$tierName])) {
            return ['ok' => false, 'error' => 'Please check your package options.'];
        }
        $roomLabels = array_column(Packages::rooms(), 'label');
        if (!in_array((string)($input['room'] ?? ''), $roomLabels, true)) {
            return ['ok' => false, 'error' => 'Please check your package options.'];
        }
        $paymentLabels = array_column(Packages::payments(), 'label');
        if (!in_array((string)($input['payment'] ?? ''), $paymentLabels, true)) {
            return ['ok' => false, 'error' => 'Please check your package options.'];
        }

        // Price is derived here, never taken from the form.
        $baseSar = Packages::priceFor($package, $date);
        $quote = Money::quote($party, $baseSar, (int)$tiers[$tierName]['extra_sar'], Packages::ageGroups());
        $rate = Money::rate();

        $db = db();
        $db->beginTransaction();
        try {
            if (!Packages::claimSeats((int)$date['id'], $seats)) {
                $db->rollBack();
                return ['ok' => false, 'error' => 'Those seats have just been taken. Please choose another date.'];
            }

            $reference = self::newReference();
            $idempotency = substr((string)($input['idempotency_key'] ?? ''), 0, 64);

            q(
                'INSERT INTO enquiries
                   (reference, kind, status, name, phone, email, notes, package_id, package_date_id,
                    depart_date, party_json, tier, room, payment, total_sar, total_lkr, rate_used,
                    extras_json, idempotency_key, created_at, locked_at, lock_reason)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [
                    $reference, 'booking', 'new',
                    substr((string)($input['name'] ?? ''), 0, 80),
                    substr((string)($input['phone'] ?? ''), 0, 30),
                    substr((string)($input['email'] ?? ''), 0, 100),
                    substr((string)($input['notes'] ?? ''), 0, 1200),
                    (int)$package['id'], (int)$date['id'], $date['depart_date'],
                    json_encode($party),
                    $tierName, (string)$input['room'], (string)$input['payment'],
                    $quote['total'], Money::lkr($quote['total']), $rate,
                    '', $idempotency, now(),
                    // The customer submitted this, so it arrives locked: what
                    // they asked for is theirs, and only an explicit unlock
                    // (recorded with a reason) lets the office change it.
                    now(), 'Submitted by the customer',
                ]
            );
            $enquiryId = (int)$db->lastInsertId();
            $db->commit();

            return ['ok' => true, 'reference' => $reference, 'enquiryId' => $enquiryId, 'total' => $quote['total'], 'rate' => $rate];
        } catch (\Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            error_log('booking failed: ' . $e->getMessage());
            return ['ok' => false, 'error' => 'We could not save your request. Please try again or call the office.'];
        }
    }

    /**
     * A booking the office takes itself: on the phone, at the counter, on
     * WhatsApp — or a website request the office has now confirmed.
     *
     * It behaves differently from createBooking() in exactly one way: the
     * seats were already claimed. Either the enquiry it is attached to claimed
     * them when the customer submitted the form, or the office is confirming a
     * request that is holding seats. So this never claims seats again, and
     * `$input['enquiry_id']` records which request it is completing.
     *
     * @return array{ok:bool, reference?:string, error?:string, enquiryId?:int}
     */
    public static function createDeskBooking(array $input): array
    {
        $existingId = (int)($input['enquiry_id'] ?? 0);
        $package = Packages::find((int)($input['package_id'] ?? 0));
        if (!$package) {
            return ['ok' => false, 'error' => 'Choose a package.'];
        }
        $date = Packages::date((int)($input['package_date_id'] ?? 0));
        if (!$date || (int)$date['package_id'] !== (int)$package['id']) {
            return ['ok' => false, 'error' => 'Choose a departure date for this package.'];
        }

        $party = [
            'adults'   => max(0, (int)($input['party']['adults'] ?? 0)),
            'children' => max(0, (int)($input['party']['children'] ?? 0)),
            'infants'  => max(0, (int)($input['party']['infants'] ?? 0)),
        ];
        if ($party['adults'] < 1) {
            return ['ok' => false, 'error' => 'At least one adult is needed.'];
        }
        $seats = Money::partySize($party);

        $tierName = (string)($input['tier'] ?? '');
        $tiers = array_column(Packages::tiers(), null, 'name');
        if (!isset($tiers[$tierName])) {
            $tierName = (string)(Packages::tiers()[0]['name'] ?? '');
        }
        $quote = Money::quote($party, Packages::priceFor($package, $date), (int)($tiers[$tierName]['extra_sar'] ?? 0), Packages::ageGroups());
        $rate = Money::rate();
        $status = in_array($input['status'] ?? 'booked', ['booked', 'contacted', 'new'], true) ? $input['status'] : 'booked';
        $reference = $existingId > 0
            ? (string)scalar('SELECT reference FROM enquiries WHERE id = ?', [$existingId], self::newReference())
            : self::newReference();

        $db = db();
        $db->beginTransaction();
        try {
            if ($existingId > 0) {
                q(
                    'UPDATE enquiries SET kind = ?, status = ?, source = ?, package_id = ?, package_date_id = ?, depart_date = ?,
                            party_json = ?, tier = ?, room = ?, payment = ?, total_sar = ?, total_lkr = ?, rate_used = ?,
                            admin_notes = ?, handled_at = ?
                      WHERE id = ?',
                    [
                        'booking', $status, 'confirmed', (int)$package['id'], (int)$date['id'], $date['depart_date'],
                        json_encode($party), $tierName,
                        (string)($input['room'] ?? ''), (string)($input['payment'] ?? ''),
                        $quote['total'], Money::lkr($quote['total']), $rate,
                        (string)($input['admin_notes'] ?? ''), now(), $existingId,
                    ]
                );
                $enquiryId = $existingId;
            } else {
                // Taken at the desk: the seats are sold now, so they leave the
                // pool and are counted as booked rather than held.
                if (!Packages::claimSeats((int)$date['id'], $seats)) {
                    $db->rollBack();
                    return ['ok' => false, 'error' => 'That date does not have ' . $seats . ' places left.'];
                }
                q(
                    'INSERT INTO enquiries
                       (reference, kind, status, name, phone, email, notes, package_id, package_date_id,
                        depart_date, party_json, tier, room, payment, total_sar, total_lkr, rate_used,
                        extras_json, admin_notes, source, idempotency_key, created_at, handled_at)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                    [
                        $reference, 'booking', $status,
                        substr((string)($input['name'] ?? 'Office booking'), 0, 80),
                        substr((string)($input['phone'] ?? ''), 0, 30),
                        substr((string)($input['email'] ?? ''), 0, 100),
                        substr((string)($input['notes'] ?? ''), 0, 1200),
                        (int)$package['id'], (int)$date['id'], $date['depart_date'],
                        json_encode($party), $tierName,
                        (string)($input['room'] ?? ''), (string)($input['payment'] ?? ''),
                        $quote['total'], Money::lkr($quote['total']), $rate,
                        '', substr((string)($input['admin_notes'] ?? ''), 0, 2000),
                        'office', '', now(), now(),
                    ]
                );
                $enquiryId = (int)$db->lastInsertId();
            }
            $db->commit();
            return ['ok' => true, 'reference' => $reference, 'enquiryId' => $enquiryId, 'total' => $quote['total']];
        } catch (\Throwable $e) {
            if ($db->inTransaction()) {
                $db->rollBack();
            }
            error_log('desk booking failed: ' . $e->getMessage());
            return ['ok' => false, 'error' => 'That booking could not be saved: ' . $e->getMessage()];
        }
    }

    /** Contact and custom-trip messages: stored, no seats involved. */
    public static function createMessage(array $input): array
    {
        $kind = (string)($input['kind'] ?? 'contact');
        if (!in_array($kind, ['contact', 'custom'], true)) {
            return ['ok' => false, 'error' => 'Unknown request type.'];
        }

        $reference = self::newReference();
        $extras = [];
        foreach (['trip', 'month', 'origin', 'travelers', 'hotel'] as $key) {
            if (!empty($input[$key])) {
                $extras[$key] = substr((string)$input[$key], 0, 80);
            }
        }

        try {
            q(
                'INSERT INTO enquiries
                   (reference, kind, status, name, phone, email, notes, extras_json, idempotency_key,
                    created_at, locked_at, lock_reason)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
                [
                    $reference, $kind, 'new',
                    substr((string)($input['name'] ?? ''), 0, 80),
                    substr((string)($input['phone'] ?? ''), 0, 30),
                    substr((string)($input['email'] ?? ''), 0, 100),
                    substr((string)($input['notes'] ?? ''), 0, 1200),
                    json_encode($extras),
                    substr((string)($input['idempotency_key'] ?? ''), 0, 64),
                    now(), now(), 'Submitted by the customer',
                ]
            );
            return ['ok' => true, 'reference' => $reference, 'enquiryId' => (int)db()->lastInsertId()];
        } catch (\Throwable $e) {
            error_log('message failed: ' . $e->getMessage());
            return ['ok' => false, 'error' => 'We could not save your message. Please try again.'];
        }
    }

    /** A double-submitted form returns the original, not a duplicate. */
    public static function findByIdempotency(string $key): ?array
    {
        if ($key === '') {
            return null;
        }
        return row('SELECT * FROM enquiries WHERE idempotency_key = ? LIMIT 1', [$key]);
    }

    // ------------------------------------------------------------- admin use

    public static function paginate(string $status = '', string $search = '', int $page = 1, int $perPage = 25, string $kind = ''): array
    {
        $where = [];
        $params = [];
        // Money still owed is a filter of its own, because "who do I have to
        // chase?" is a different question from "who is waiting for a reply?"
        // and mixing the two is how a balance quietly goes uncollected.
        if ($status === 'owing') {
            $status = '';
            $where[] = "e.status IN ('booked','contacted')";
            $where[] = '(e.total_lkr - COALESCE((SELECT SUM(p.amount_lkr) FROM payments p WHERE p.enquiry_id = e.id), 0)) > 0';
        }
        // Every column is qualified: the list query joins `packages`, which also
        // has a `name`, so a bare `name` is ambiguous — which is how the search
        // box came to crash for anybody who typed in it.
        if ($kind !== '') {
            $where[] = 'e.kind = :kind';
            $params['kind'] = $kind;
        }
        if ($status !== '') {
            $where[] = 'e.status = :status';
            $params['status'] = $status;
        }
        if ($search !== '') {
            $where[] = '(e.name LIKE :search OR e.phone LIKE :search2 OR e.email LIKE :search3 OR e.reference LIKE :search4)';
            $like = '%' . $search . '%';
            $params['search'] = $like;
            $params['search2'] = $like;
            $params['search3'] = $like;
            $params['search4'] = $like;
        }
        // The count runs on `enquiries` alone, so the `e.` prefix has to come off.
        $plain = $where ? ' WHERE ' . str_replace('e.', '', implode(' AND ', $where)) : '';
        $total = (int)scalar('SELECT COUNT(*) FROM enquiries' . $plain, $params, 0);
        $clause = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $offset = max(0, ($page - 1) * $perPage);

        // Each row carries what has been received, so the list can show a
        // balance without one query per row.
        $items = rows(
            'SELECT e.*, p.name AS package_name,
                    COALESCE((SELECT SUM(pay.amount_lkr) FROM payments pay WHERE pay.enquiry_id = e.id), 0) AS paid_lkr
               FROM enquiries e LEFT JOIN packages p ON p.id = e.package_id'
            . $clause . ' ORDER BY e.created_at DESC, e.id DESC LIMIT ' . $perPage . ' OFFSET ' . $offset,
            $params
        );

        return ['items' => $items, 'total' => $total, 'page' => $page, 'perPage' => $perPage,
                'pages' => max(1, (int)ceil($total / $perPage))];
    }

    public static function find(int $id): ?array
    {
        return row(
            'SELECT e.*, p.name AS package_name, p.slug AS package_slug
               FROM enquiries e LEFT JOIN packages p ON p.id = e.package_id WHERE e.id = ?',
            [$id]
        );
    }

    public static function setStatus(int $id, string $status): void
    {
        if (!in_array($status, ['new', 'contacted', 'booked', 'lost', 'expired'], true)) {
            return;
        }
        q('UPDATE enquiries SET status = ?, handled_at = ? WHERE id = ?', [$status, now(), $id]);
    }

    public static function setAdminNotes(int $id, string $notes): void
    {
        q('UPDATE enquiries SET admin_notes = ? WHERE id = ?', [substr($notes, 0, 2000), $id]);
    }

    /**
     * How many bookings still owe money, for the "Still owed" chip.
     *
     * Counted the same way `paginate('owing')` filters, because a chip whose
     * number disagrees with the list it opens is worse than no chip.
     */
    public static function owingCounts(): array
    {
        return ['owing' => (int) scalar(
            "SELECT COUNT(*) FROM enquiries e
              WHERE e.status IN ('booked','contacted')
                AND (e.total_lkr - COALESCE((SELECT SUM(p.amount_lkr) FROM payments p
                      WHERE p.enquiry_id = e.id), 0)) > 0",
            [],
            0
        )];
    }

    public static function counts(): array
    {
        $out = ['new' => 0, 'contacted' => 0, 'booked' => 0, 'lost' => 0, 'expired' => 0, 'total' => 0];
        foreach (rows('SELECT status, COUNT(*) AS n FROM enquiries GROUP BY status') as $row) {
            $out[$row['status']] = (int)$row['n'];
            $out['total'] += (int)$row['n'];
        }
        return $out;
    }

    /** CSV export for the office. */
    public static function exportRows(): array
    {
        return rows(
            'SELECT e.reference, e.kind, e.status, e.name, e.phone, e.email, e.notes,
                    p.name AS package, e.depart_date, e.party_json, e.tier, e.room, e.payment,
                    e.total_sar, e.total_lkr, e.created_at
               FROM enquiries e LEFT JOIN packages p ON p.id = e.package_id
              ORDER BY e.created_at DESC'
        );
    }
}
