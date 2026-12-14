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
    ];

    /**
     * Bring the database up to date. Called once per request from bootstrap;
     * cheap, because the first thing it does is read one row.
     */
    public static function run(): void
    {
        try {
            self::ensureVersionTable();
            $current = self::current();
            foreach (self::STEPS as [$version, $label, $tables]) {
                if ($version <= $current) {
                    continue;
                }
                foreach ($tables as $table => $columns) {
                    foreach ($columns as $column => $definition) {
                        self::addColumn($table, $column, $definition);
                    }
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

    private static function quote(string $name): string
    {
        // Only ever called with names from STEPS above, never with input.
        return '`' . str_replace('`', '', $name) . '`';
    }
}
