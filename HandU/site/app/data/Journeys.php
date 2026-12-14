<?php
/**
 * What the agency sells.
 *
 * Hajj and Umrah were hardcoded: a two-option dropdown and a filter that only
 * recognised those two words. This is the table of them instead, so adding
 * "Ziyarah tour" or "Ramadan in Madinah" is typing a name in the admin — and the
 * price filter, the packages page and the trip form all follow without a
 * developer.
 */

declare(strict_types=1);

namespace App\Data;

final class Journeys
{
    /** Every type, in the order the office arranged them. */
    public static function all(bool $publishedOnly = false): array
    {
        $sql = 'SELECT * FROM journey_types' . ($publishedOnly ? ' WHERE is_published = 1' : '')
            . ' ORDER BY sort_order, id';
        return rows($sql);
    }

    /** The names alone, which is what a dropdown and a filter want. */
    public static function names(bool $publishedOnly = true): array
    {
        return array_column(self::all($publishedOnly), 'name');
    }

    /**
     * The office's own one-liner for a journey, or a plain fallback.
     *
     * A destination nobody described should not inherit Umrah's sentence about
     * Makkah — the page would be quietly wrong about where it goes.
     */
    public static function blurbFor(string $name): string
    {
        $blurb = (string) scalar('SELECT blurb FROM journey_types WHERE name = ?', [$name], '');
        return $blurb !== '' ? $blurb : 'Group departures with a guide, from Sri Lanka.';
    }

    public static function find(int $id): ?array
    {
        return row('SELECT * FROM journey_types WHERE id = ?', [$id]);
    }

    /**
     * Add or rename a type.
     *
     * Returns an error sentence, or null when it was saved. Rejecting a
     * duplicate matters: two rows called "Umrah" would split the filter and
     * quietly hide packages from one of them.
     */
    public static function save(int $id, array $input): ?string
    {
        $name = trim((string) ($input['name'] ?? ''));
        if ($name === '') {
            return 'Give the journey a name, like Umrah or Ziyarah.';
        }
        $name = substr($name, 0, 40);
        $clash = (int) scalar(
            'SELECT COUNT(*) FROM journey_types WHERE name = ? AND id <> ?',
            [$name, $id],
            0
        );
        if ($clash > 0) {
            return 'There is already a journey called ' . $name . '.';
        }

        $blurb = substr(trim((string) ($input['blurb'] ?? '')), 0, 160);
        $published = !empty($input['is_published']) ? 1 : 0;
        $order = (int) ($input['sort_order'] ?? 0);

        if ($id > 0) {
            $old = self::find($id);
            if (!$old) {
                return 'That journey is no longer here.';
            }
            q('UPDATE journey_types SET name = ?, blurb = ?, is_published = ?, sort_order = ? WHERE id = ?',
                [$name, $blurb, $published, $order, $id]);
            // Packages carry the type as a name, so a rename must follow it or
            // the packages vanish from the filter they belonged to.
            if ($old['name'] !== $name) {
                q('UPDATE packages SET trip_type = ? WHERE trip_type = ?', [$name, $old['name']]);
            }
            return null;
        }

        q('INSERT INTO journey_types (name, blurb, is_published, sort_order) VALUES (?,?,?,?)',
            [$name, $blurb, $published, $order]);
        return null;
    }

    /** How many packages use a type — deleting one in use would orphan them. */
    public static function packageCount(string $name): int
    {
        return (int) scalar('SELECT COUNT(*) FROM packages WHERE trip_type = ?', [$name], 0);
    }

    public static function delete(int $id): ?string
    {
        $type = self::find($id);
        if (!$type) {
            return null;
        }
        $inUse = self::packageCount((string) $type['name']);
        if ($inUse > 0) {
            return 'You cannot remove ' . $type['name'] . ': ' . $inUse
                . ' package' . ($inUse === 1 ? '' : 's') . ' still use it. Move them first.';
        }
        q('DELETE FROM journey_types WHERE id = ?', [$id]);
        return null;
    }
}
