<?php
/**
 * Small, forward-only migrations.
 *
 * The site shipped without one, which meant a schema change was a manual
 * `ALTER TABLE` on the live database — or, in practice, a broken screen. This
 * runs at boot, remembers what it has done in `schema_version`, and each step is
 * written so that running it twice is harmless.
 *
 * Rules for adding one:
 *   - append, never renumber: the version numbers are already on live sites;
 *   - `IF NOT EXISTS` or a guard, because a fresh install may have the column
 *     already from `schema.sql`;
 *   - never destroy data. A migration that needs to drop something is a
 *     conversation, not a step in this list.
 */

declare(strict_types=1);

namespace App\Support;

final class Migrations
{
    /**
     * [version, description, statements].
     *
     * `{col}` guards are handled by `run()`: for SQLite, adding a column that
     * exists is an error, so the statements are checked first.
     */
    private const STEPS = [
        [
            1,
            'Remember which booking fields belong to the customer',
            [
                'enquiries' => [
                    'locked_at'       => 'DATETIME DEFAULT NULL',
                    'locked_by'       => 'INT UNSIGNED DEFAULT NULL',
                    'lock_reason'     => "VARCHAR(200) NOT NULL DEFAULT ''",
                    'unlocked_reason' => "VARCHAR(200) NOT NULL DEFAULT ''",
                    'unlocked_at'     => 'DATETIME DEFAULT NULL',
                    'unlocked_by'     => 'INT UNSIGNED DEFAULT NULL',
                ],
            ],
        ],
        [
            2,
            'Record how a booking reached us, so an office booking never expires',
            [
                'enquiries' => [
                    'source' => "VARCHAR(16) NOT NULL DEFAULT 'website'",
                ],
            ],
        ],
        [
            3,
            'Start recording money received against a booking',
            [],
            [
                // The same DDL as schema.sql, so a fresh install and an upgrade
                // end up with tables that match instead of merely similar.
                // "IF NOT EXISTS" is what makes re-running safe on a database
                // that already came from schema.sql (a seeded demo install).
                "CREATE TABLE IF NOT EXISTS payments (
                   id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                   enquiry_id INT UNSIGNED NOT NULL,
                   amount_lkr INT UNSIGNED NOT NULL,
                   method VARCHAR(30) NOT NULL DEFAULT 'cash',
                   reference VARCHAR(60) NOT NULL DEFAULT '',
                   note VARCHAR(200) NOT NULL DEFAULT '',
                   received_on DATE NOT NULL,
                   recorded_by INT UNSIGNED DEFAULT NULL,
                   created_at DATETIME NOT NULL,
                   PRIMARY KEY (id),
                   KEY idx_payment_enquiry (enquiry_id)
                 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            ],
        ],
        [
            4,
            'Let the agency sell more than Hajj and Umrah',
            [],
            [
                // The table of what the agency sells. Hajj and Umrah are rows
                // here rather than words in the code, so a third destination is
                // typed in the admin, not written by a developer.
                "CREATE TABLE IF NOT EXISTS journey_types (
                   id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                   name VARCHAR(40) NOT NULL,
                   blurb VARCHAR(160) NOT NULL DEFAULT '',
                   is_published TINYINT NOT NULL DEFAULT 1,
                   sort_order INT NOT NULL DEFAULT 0,
                   PRIMARY KEY (id)
                 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
                // A longer name needs a longer column: 'Ramadan in Jerusalem'.
                // SQLite has no ALTER … MODIFY (and no real column lengths), so
                // the MySQL install gets the widening and SQLite is already
                // elastic. Done through a placeholder the loader resolves.
                '{widen}',
            ],
            // A site that already has packages still needs the two kinds it uses.
            // `SELECT ... WHERE NOT EXISTS` without a FROM is invalid in SQLite,
            // so the guard is a dummy row: one row, always, unless it exists.
            "INSERT INTO journey_types (name, blurb, sort_order)
               SELECT 'Umrah', 'A shorter journey to Makkah and Madinah, any time of year.', 1
                FROM (SELECT 1) AS once
                WHERE NOT EXISTS (SELECT 1 FROM journey_types WHERE name = 'Umrah')",
            "INSERT INTO journey_types (name, blurb, sort_order)
               SELECT 'Hajj', 'The pilgrimage in the days of Dhul Hijjah, with a group leader.', 2
                FROM (SELECT 1) AS once
                WHERE NOT EXISTS (SELECT 1 FROM journey_types WHERE name = 'Hajj')",
            // A site that has its own types keeps them; these are only added when
            // the table is empty, which is the upgrading-a-live-site case.
            "INSERT INTO journey_types (name, blurb, sort_order)
               SELECT DISTINCT trip_type, '', 10 FROM packages
                WHERE trip_type <> ''
                  AND NOT EXISTS (SELECT 1 FROM journey_types jt WHERE jt.name = packages.trip_type)",
        ],
        [
            5,
            'Let the office choose the photographs the site opens with',
            [],
            [
                // The hero and the loading screen were fixed slugs in the
                // templates: `makkah-hero` and `splash-night`. The office could
                // upload a photograph but had no way to say "use this one here".
                "INSERT INTO settings (`group`, `key`, value, label, input_type, sort_order)
                 SELECT 'home', 'hero_photo', 'makkah-hero',
                        'The big photograph at the top of the home page', 'photo', 58
                  WHERE NOT EXISTS (SELECT 1 FROM settings WHERE `key` = 'hero_photo')",
                "INSERT INTO settings (`group`, `key`, value, label, input_type, sort_order)
                 SELECT 'home', 'next_departure_label', 'Next departure',
                        'Wording above the next departure on the home page', 'text', 57
                  WHERE NOT EXISTS (SELECT 1 FROM settings WHERE `key` = 'next_departure_label')",
                "INSERT INTO settings (`group`, `key`, value, label, input_type, sort_order)
                 SELECT 'home', 'packages_lede',
                        'Choose from our carefully designed packages for a blessed journey.',
                        'What the packages page says under its heading', 'textarea', 59
                  WHERE NOT EXISTS (SELECT 1 FROM settings WHERE `key` = 'packages_lede')",
                "INSERT INTO settings (`group`, `key`, value, label, input_type, sort_order)
                 SELECT 'splash', 'splash_photo', 'splash-night',
                        'The photograph behind the opening screen', 'photo', 94
                  WHERE NOT EXISTS (SELECT 1 FROM settings WHERE `key` = 'splash_photo')",
            ],
        ],
    ];

    /**
     * Bring the database up to date. Called once per request from bootstrap;
     * cheap, because the first thing it does is read one row.
     */
    public static function run(): void
    {
        try {
            // A database with no schema at all is not an old install, it is one
            // the installer is about to build. Migrating first would create
            // tables that schema.sql then tries to create again, and the import
            // would die halfway. Let the installer own a blank database.
            if (!self::hasSchema()) {
                return;
            }
            self::ensureVersionTable();
            $current = self::current();
            foreach (self::STEPS as $step) {
                [$version, $label, $tables] = $step;
                $statements = $step[3] ?? [];
                if ($version <= $current) {
                    continue;
                }
                foreach ($tables as $table => $columns) {
                    foreach ($columns as $column => $definition) {
                        self::addColumn($table, $column, $definition);
                    }
                }
                foreach ($statements ?? [] as $statement) {
                    if ($statement === '{widen}') {
                        if (db()->getAttribute(\PDO::ATTR_DRIVER_NAME) !== 'sqlite') {
                            q('ALTER TABLE packages MODIFY trip_type VARCHAR(40) NOT NULL');
                        }
                        continue;
                    }
                    q(self::dialect($statement));
                }
                q('INSERT INTO schema_version (version, note, applied_at) VALUES (?,?,?)',
                    [$version, $label, gmdate('Y-m-d H:i:s')]);
                $current = $version;
            }
        } catch (\Throwable $e) {
            // A migration must never take the site down: the installer is the
            // path for a database that cannot be brought forward, and a screen
            // that still works beats one that explains itself with a stack trace.
            error_log('migration: ' . $e->getMessage());
        }
    }

    /** Has schema.sql been imported here already? */
    private static function hasSchema(): bool
    {
        $sqlite = db()->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'sqlite';
        $sql = $sqlite
            ? "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'enquiries'"
            : "SELECT COUNT(*) FROM information_schema.tables
                WHERE table_schema = DATABASE() AND table_name = 'enquiries'";
        return (int) scalar($sql, [], 0) > 0;
    }

    public static function current(): int
    {
        try {
            return (int)scalar('SELECT COALESCE(MAX(version), 0) FROM schema_version', [], 0);
        } catch (\Throwable $e) {
            return 0;
        }
    }

    private static function ensureVersionTable(): void
    {
        $driver = db()->getAttribute(\PDO::ATTR_DRIVER_NAME);
        if ($driver === 'sqlite') {
            q('CREATE TABLE IF NOT EXISTS schema_version (
                 version INT NOT NULL PRIMARY KEY,
                 note VARCHAR(200) NOT NULL DEFAULT \'\',
                 applied_at DATETIME NOT NULL
               )');
            return;
        }
        q('CREATE TABLE IF NOT EXISTS schema_version (
             version INT NOT NULL PRIMARY KEY,
             note VARCHAR(200) NOT NULL DEFAULT \'\',
             applied_at DATETIME NOT NULL
           ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    }

    /** Add a column unless the table already has it. */
    private static function addColumn(string $table, string $column, string $definition): void
    {
        if (self::hasColumn($table, $column)) {
            return;
        }
        if (!self::hasTable($table)) {
            // No table means a half-installed database; the installer will
            // create everything from schema.sql instead.
            return;
        }
        q('ALTER TABLE ' . self::quote($table) . ' ADD COLUMN ' . self::quote($column) . ' ' . $definition);
    }

    private static function hasTable(string $table): bool
    {
        try {
            db()->query('SELECT 1 FROM ' . self::quote($table) . ' LIMIT 1');
            return true;
        } catch (\Throwable $e) {
            return false;
        }
    }

    private static function hasColumn(string $table, string $column): bool
    {
        try {
            if (db()->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'sqlite') {
                foreach (rows('PRAGMA table_info(' . self::quote($table) . ')', []) as $info) {
                    if (($info['name'] ?? '') === $column) {
                        return true;
                    }
                }
                return false;
            }
            foreach (rows('SHOW COLUMNS FROM ' . self::quote($table), []) as $info) {
                if (($info['Field'] ?? '') === $column) {
                    return true;
                }
            }
            return false;
        } catch (\Throwable $e) {
            return false;
        }
    }

    /**
     * Put a statement into the dialect this database speaks.
     */
    private static function dialect(string $sql): string
    {
        $sqlite = db()->getAttribute(\PDO::ATTR_DRIVER_NAME) === 'sqlite';
        // Statements are written once, in MySQL's spelling, because that is what
        // ships. The demo and the tests run on SQLite and reuse the same
        // translator the schema file goes through, so there is still only one
        // description of this table.
        return $sqlite ? SqlDialect::toSqlite($sql) : $sql;
    }

    private static function quote(string $name): string
    {
        // Only ever called with names from STEPS above, never with input.
        return '`' . str_replace('`', '', $name) . '`';
    }
}
