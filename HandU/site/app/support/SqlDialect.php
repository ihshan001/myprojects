<?php
/**
 * SQL dialect bridge.
 *
 * The product ships ONE schema file, written for MySQL, because that is what
 * every buyer's cPanel gives them and what phpMyAdmin imports.
 *
 * The browser showroom demo and the automated tests need the same schema on
 * SQLite. Rather than maintain a second hand-written schema that would drift,
 * this translates the MySQL file at load time.
 *
 * This function is never used in production. If it ever breaks, the site still
 * runs — only the demo and the tests are affected.
 */

declare(strict_types=1);

namespace App\Support;

final class SqlDialect
{
    /** Rewrite MySQL DDL/DML into what SQLite accepts. */
    public static function toSqlite(string $sql): string
    {
        $sql = preg_replace('/^--.*$/m', '', $sql) ?? $sql;          // comments
        $sql = preg_replace('/^SET NAMES.*$/m', '', $sql) ?? $sql;    // MySQL only
        $sql = preg_replace('/ENGINE=\w+ DEFAULT CHARSET=\w+/', '', $sql) ?? $sql;

        $sql = str_replace(['`group`', '`key`'], ['"group"', '"key"'], $sql);
        $sql = str_replace('`', '', $sql);

        // Identifier types.
        $sql = str_replace('INT UNSIGNED NOT NULL AUTO_INCREMENT', 'INTEGER', $sql);
        $sql = str_replace('AUTO_INCREMENT', '', $sql);

        // Index declarations move inside the column list or are dropped; SQLite
        // accepts UNIQUE (cols) but not named KEY lines.
        $sql = preg_replace('/^\s*KEY \w+ \([^)]*\),?\s*$/m', '', $sql) ?? $sql;
        $sql = preg_replace('/UNIQUE KEY \w+ \(([^)]*)\)/', 'UNIQUE ($1)', $sql) ?? $sql;
        $sql = preg_replace('/CONSTRAINT \w+ FOREIGN KEY/', 'FOREIGN KEY', $sql) ?? $sql;
        $sql = preg_replace('/,\s*\n\s*\)/', "\n)", $sql) ?? $sql;

        // MySQL date helpers used by the seed.
        $sql = preg_replace(
            '/DATE_ADD\(CURDATE\(\),\s*INTERVAL\s+(\d+)\s+DAY\)/',
            "date('now','+$1 days')",
            $sql
        ) ?? $sql;

        return $sql;
    }
}
