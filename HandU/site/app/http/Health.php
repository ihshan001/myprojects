<?php
/**
 * System health.
 *
 * The page that turns "it worked on my machine" into "it works here": PHP
 * version, extensions, database, writable folders, schema version. Run it on
 * every install, especially on a new cPanel host (PLAN-BACKEND.md §4).
 */

declare(strict_types=1);

namespace App\Http;

final class Health
{
    public static function run(): array
    {
        $checks = [];

        $checks[] = self::item(
            'PHP version',
            PHP_VERSION,
            PHP_VERSION_ID >= 80200,
            'Needs 8.2 or newer. Older versions are missing syntax this site uses.'
        );

        $driver = (string)config('driver', 'mysql');

        // Every extension except the MySQL driver is needed on any host.
        foreach (['pdo', 'mbstring', 'json', 'session'] as $extension) {
            $checks[] = self::item(
                'Extension: ' . $extension,
                extension_loaded($extension) ? 'loaded' : 'missing',
                extension_loaded($extension),
                'Usually present; ask the host if missing.'
            );
        }

        // pdo_* is named after the driver in use, so the demo build (SQLite) is
        // not marked broken for lacking a MySQL driver it will never call.
        $pdoDriver = $driver === 'sqlite' ? 'pdo_sqlite' : 'pdo_mysql';
        $checks[] = self::item(
            'Extension: ' . $pdoDriver,
            extension_loaded($pdoDriver) ? 'loaded' : 'missing',
            extension_loaded($pdoDriver),
            $driver === 'sqlite' ? 'Required for the SQLite demo database.' : 'Required to reach MySQL.'
        );

        $checks[] = self::item(
            'Extension: gd (image resizing)',
            extension_loaded('gd') ? 'loaded' : 'missing',
            extension_loaded('gd'),
            'Optional. Without it, uploads are stored at their original size.'
        );

        // Database.
        try {
            $version = $driver === 'sqlite'
                ? 'SQLite ' . (string)scalar('SELECT sqlite_version()', [], 'unknown')
                : 'MySQL ' . (string)scalar('SELECT VERSION()', [], 'unknown');
            $tables = $driver === 'sqlite'
                ? (int)scalar("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table'", [], 0)
                : (int)scalar(
                    'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()',
                    [],
                    0
                );
            $checks[] = self::item('Database connection', $version, true, 'Reachable.');
            $checks[] = self::item(
                'Schema',
                $tables . ' tables',
                $tables >= 15,
                $tables < 15 ? 'The installer has not finished. Re-run /install.' : 'All tables present.'
            );
            $installed = (string)scalar("SELECT value FROM schema_meta WHERE `key` = 'version'", [], '?');
            $checks[] = self::item('Schema version', $installed, true, '');
        } catch (\Throwable $e) {
            $checks[] = self::item('Database connection', 'failed', false, 'Check config.local.php.');
        }

        // Writable folders.
        foreach (['public/uploads', 'storage'] as $folder) {
            $path = nah_path($folder);
            if (!is_dir($path)) {
                @mkdir($path, 0775, true);
            }
            $writable = is_dir($path) && is_writable($path);
            $checks[] = self::item(
                'Writable: ' . $folder,
                $writable ? 'yes' : 'no',
                $writable,
                'Needs permission 0755 or 0775.'
            );
        }

        // Upload limits, a common surprise on shared hosts.
        $maxUpload = (string)ini_get('upload_max_filesize');
        $checks[] = self::item('Upload limit', $maxUpload, true, 'Photos are resized before upload to stay under this.');

        $checks[] = self::item(
            'Base path',
            ($GLOBALS['nah']['base'] === '' ? '(root)' : $GLOBALS['nah']['base']),
            true,
            'Set base_path in config.local.php if the site lives in a subfolder.'
        );

        return $checks;
    }

    /** @param array<int, array{label:string,value:string,ok:bool,note:string}> $checks */
    public static function allPassed(array $checks): bool
    {
        foreach ($checks as $check) {
            // Warnings that are reported but not fatal.
            if (!$check['ok'] && !str_contains($check['label'], 'gd')) {
                return false;
            }
        }
        return true;
    }

    private static function item(string $label, string $value, bool $ok, string $note): array
    {
        return ['label' => $label, 'value' => $value, 'ok' => $ok, 'note' => $note];
    }
}
