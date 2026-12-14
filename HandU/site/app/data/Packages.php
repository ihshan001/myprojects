<?php
/**
 * Packages: reads and the seat claim.
 *
 * The only place that knows how a package is stored. Views receive arrays.
 */

declare(strict_types=1);

namespace App\Data;

use App\Support\Money;
use App\Support\Settings;

final class Packages
{
    /** All published packages, ordered. */
    public static function all(bool $includeUnpublished = false): array
    {
        $sql = 'SELECT * FROM packages';
        if (!$includeUnpublished) {
            $sql .= ' WHERE is_published = 1';
        }
        $sql .= ' ORDER BY sort_order, id';
        return rows($sql);
    }

    public static function byType(string $type, bool $includeUnpublished = false): array
    {
        $sql = 'SELECT * FROM packages WHERE trip_type = ?';
        if (!$includeUnpublished) {
            $sql .= ' AND is_published = 1';
        }
        $sql .= ' ORDER BY sort_order, id';
        return rows($sql, [$type]);
    }

    public static function featured(int $limit = 3): array
    {
        return rows(
            'SELECT * FROM packages WHERE is_published = 1 AND is_featured = 1 ORDER BY sort_order, id LIMIT ' . max(1, $limit)
        );
    }

    public static function find(int $id): ?array
    {
        return row('SELECT * FROM packages WHERE id = ?', [$id]);
    }

    public static function findBySlug(string $slug): ?array
    {
        return row('SELECT * FROM packages WHERE slug = ?', [$slug]);
    }

    /** Inclusions as [icon, label] pairs, which is what the templates expect. */
    public static function includes(int $packageId): array
    {
        return rows(
            'SELECT icon, label FROM package_includes WHERE package_id = ? ORDER BY sort_order, id',
            [$packageId]
        );
    }

    public static function hotels(int $packageId): array
    {
        return rows(
            'SELECT * FROM package_hotels WHERE package_id = ? ORDER BY sort_order, id',
            [$packageId]
        );
    }

    /**
     * Open departures for a package, soonest first.
     *
     * "Open" means a date in the future with seats for sale — not merely
     * is_open = 1, because a date can sell out and stay flagged open.
     */
    public static function departures(int $packageId, bool $onlyAvailable = true): array
    {
        $sql = 'SELECT * FROM package_dates
                 WHERE package_id = :package
                   AND is_open = 1
                   AND depart_date >= :today';
        if ($onlyAvailable) {
            $sql .= ' AND seats_left > 0';
        }
        $sql .= ' ORDER BY depart_date';
        return rows($sql, ['today' => gmdate('Y-m-d'), 'package' => $packageId]);
    }

    /** Every departure across all live packages, for the /departures page. */
    public static function allUpcoming(int $limit = 40): array
    {
        return rows(
            'SELECT d.*, p.name, p.slug, p.trip_type, p.days, p.stars, p.cover_image, p.price_sar
               FROM package_dates d
               JOIN packages p ON p.id = d.package_id
              WHERE p.is_published = 1
                AND d.is_open = 1
                AND d.seats_left > 0
                AND d.depart_date >= :today
              ORDER BY d.depart_date
              LIMIT ' . max(1, $limit),
            ['today' => gmdate('Y-m-d')]
        );
    }

    public static function date(int $id): ?array
    {
        return row('SELECT * FROM package_dates WHERE id = ?', [$id]);
    }

    /** The next departure with seats, for the home screen ticket. */
    public static function nextDeparture(string $type = ''): ?array
    {
        $sql = 'SELECT d.*, p.name, p.slug, p.trip_type, p.days, p.stars, p.cover_image, p.price_sar
                  FROM package_dates d
                  JOIN packages p ON p.id = d.package_id
                 WHERE p.is_published = 1 AND d.is_open = 1 AND d.seats_left > 0
                   AND d.depart_date >= :today';
        $params = ['today' => gmdate('Y-m-d')];
        if ($type !== '') {
            $sql .= ' AND p.trip_type = :type';
            $params['type'] = $type;
        }
        $sql .= ' ORDER BY d.depart_date LIMIT 1';
        return row($sql, $params);
    }

    /**
     * Every departure on every package in a date range — the back office's
     * calendar and its departures list both read this.
     *
     * Unlike allUpcoming() this ignores published state, seat counts and the
     * future: an office has to see the date it closed and the date that sold
     * out, which is exactly what the public query filters away.
     */
    public static function calendarByMonth(string $from, string $to): array
    {
        return rows(
            'SELECT d.*, p.name, p.slug, p.trip_type, p.days, p.stars, p.price_sar, p.is_published
               FROM package_dates d
               JOIN packages p ON p.id = d.package_id
              WHERE d.depart_date >= :from AND d.depart_date <= :to
              ORDER BY d.depart_date, p.name',
            ['from' => $from, 'to' => $to]
        );
    }

    /**
     * Departures with how many bookings each has taken.
     *
     * The count is bookings, not seats: an enquiry is one party whether it
     * brings one pilgrim or five, and the office asks "who is on this date?"
     * before it asks "how many seats?".
     */
    public static function departuresForAdmin(string $filter = 'upcoming'): array
    {
        // Which dates, and the one parameter that clause needs. Kept together
        // so a filter can never end up with a placeholder it has no value for.
        [$where, $params] = match ($filter) {
            'past'   => ['d.depart_date < :today', ['today' => gmdate('Y-m-d')]],
            'closed' => ['d.is_open = 0', []],
            'all'    => ['1 = 1', []],
            default  => ['d.depart_date >= :today', ['today' => gmdate('Y-m-d')]],
        };
        return rows(
            'SELECT d.*, p.name, p.slug, p.trip_type, p.days, p.stars, p.price_sar,
                    (SELECT COUNT(*) FROM enquiries e
                      WHERE e.package_date_id = d.id AND e.kind = \'booking\'
                        AND e.status IN (\'new\', \'contacted\', \'booked\')) AS bookings,
                    (SELECT COUNT(*) FROM enquiries e
                      WHERE e.package_date_id = d.id AND e.kind = \'booking\') AS linked_bookings
               FROM package_dates d
               JOIN packages p ON p.id = d.package_id
              WHERE ' . $where . '
              ORDER BY d.depart_date, p.name',
            $params
        );
    }

    /**
     * Fill a month grid: leading blanks for the weekdays before the first of the
     * month, then the days themselves, so a calendar can be drawn as 7 columns
     * without arithmetic in the template.
     *
     * Returns ['label' => 'December 2026', 'cells' => [null, null, 1, 2, …]].
     */
    public static function monthGrid(int $year, int $month): array
    {
        $first = mktime(0, 0, 0, $month, 1, $year) ?: 0;
        $days = (int)date('t', $first);
        // date('N') is 1..7 with Monday first; the grid runs Monday to Sunday.
        $lead = (int)date('N', $first) - 1;
        $cells = array_merge(array_fill(0, $lead, null), range(1, $days));
        return [
            'label' => date('F Y', $first),
            'year' => $year,
            'month' => $month,
            'cells' => $cells,
            'days' => $days,
        ];
    }

    /**
     * Claim seats for a submitted request.
     *
     * ONE statement does the check and the decrement together, so two families
     * cannot both be promised the last two seats. rowCount() === 1 means this
     * request won them; 0 means someone else did.
     *
     * This is the heart of the booking model (PLAN-BUILD.md §3).
     */
    public static function claimSeats(int $dateId, int $seats): bool
    {
        if ($seats < 1) {
            return false;
        }
        $stmt = q(
            'UPDATE package_dates
                SET seats_left = seats_left - :seats,
                    seats_held = seats_held + :seats2
              WHERE id = :id AND seats_left >= :seats3',
            ['seats' => $seats, 'seats2' => $seats, 'id' => $dateId, 'seats3' => $seats]
        );
        return $stmt->rowCount() === 1;
    }

    /** Give seats back — a released hold or a cancelled enquiry. */
    public static function releaseSeats(int $dateId, int $seats): void
    {
        if ($seats < 1) {
            return;
        }
        q(
            'UPDATE package_dates
                SET seats_left = seats_left + :s1,
                    seats_held = CASE WHEN seats_held >= :s2 THEN seats_held - :s3 ELSE 0 END
              WHERE id = :id',
            ['s1' => $seats, 's2' => $seats, 's3' => $seats, 'id' => $dateId]
        );
    }

    /** The office sold seats by phone: take them out of circulation. */
    public static function takeOffSale(int $dateId, int $seats): bool
    {
        $stmt = q(
            'UPDATE package_dates SET seats_left = seats_left - :a WHERE id = :id AND seats_left >= :b',
            ['a' => $seats, 'id' => $dateId, 'b' => $seats]
        );
        return $stmt->rowCount() === 1;
    }

    /**
     * Release holds older than the configured window.
     * Called by the cron script and by the admin dashboard.
     */
    public static function releaseExpiredHolds(int $hours = 24): int
    {
        $cutoff = gmdate('Y-m-d H:i:s', time() - $hours * 3600);
        $expired = rows(
            // Only holds the website took. A booking the office entered — or
            // one the office has since confirmed — keeps its seats however
            // long the office takes to come back to the customer.
            "SELECT id, package_date_id, party_json FROM enquiries
              WHERE status = 'new' AND package_date_id IS NOT NULL AND created_at < ?
                AND source NOT IN ('office', 'confirmed')",
            [$cutoff]
        );
        $released = 0;
        foreach ($expired as $enquiry) {
            $party = json_decode($enquiry['party_json'] ?: '{}', true) ?: [];
            $seats = Money::partySize($party);
            if ($seats > 0) {
                self::releaseSeats((int)$enquiry['package_date_id'], $seats);
                q("UPDATE enquiries SET status = 'expired' WHERE id = ?", [$enquiry['id']]);
                $released++;
            }
        }
        return $released;
    }

    // ------------------------------------------------------------- quoting

    public static function tiers(): array
    {
        return rows('SELECT * FROM tiers ORDER BY sort_order, id');
    }

    public static function ageGroups(): array
    {
        return rows('SELECT * FROM age_groups ORDER BY sort_order');
    }

    public static function rooms(): array
    {
        return rows('SELECT * FROM room_types ORDER BY sort_order, id');
    }

    public static function payments(): array
    {
        return rows('SELECT * FROM payment_options ORDER BY sort_order, id');
    }

    /** Price for a datemart, honouring a per-date override. */
    public static function priceFor(array $package, ?array $date = null): int
    {
        if ($date !== null && !empty($date['price_override_sar'])) {
            return (int)$date['price_override_sar'];
        }
        return (int)$package['price_sar'];
    }
}
