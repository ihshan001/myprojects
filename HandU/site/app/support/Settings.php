<?php
/**
 * Settings: every editable string on the site.
 *
 * Loaded once per request as a flat key => value map. Templates call
 * setting('hero_title_1'). The admin edits rows; no code changes.
 */

declare(strict_types=1);

namespace App\Support;

final class Settings
{
    private static ?array $cache = null;

    public static function all(): array
    {
        if (self::$cache !== null) {
            return self::$cache;
        }
        try {
            $rows = rows('SELECT `key`, value FROM settings');
            self::$cache = array_column($rows, 'value', 'key');
        } catch (\Throwable $e) {
            error_log('settings load failed: ' . $e->getMessage());
            self::$cache = [];
        }
        return self::$cache;
    }

    public static function get(string $key, string $default = ''): string
    {
        $all = self::all();
        return isset($all[$key]) && $all[$key] !== '' ? (string)$all[$key] : $default;
    }

    public static function int(string $key, int $default = 0): int
    {
        $value = self::get($key, (string)$default);
        return is_numeric($value) ? (int)$value : $default;
    }

    public static function float(string $key, float $default = 0.0): float
    {
        $value = self::get($key, (string)$default);
        return is_numeric($value) ? (float)$value : $default;
    }

    /** A comma-separated setting as a list. */
    public static function list(string $key, array $default = []): array
    {
        $value = self::get($key, '');
        if ($value === '') {
            return $default;
        }
        return array_values(array_filter(array_map('trim', explode(',', $value))));
    }

    public static function forget(): void
    {
        self::$cache = null;
    }

    /** Grouped rows for the admin editor. */
    /** text|textarea|number|tel|email|url|photo — how a setting should be edited. */
    public static function inputType(string $key): string
    {
        return (string) scalar('SELECT input_type FROM settings WHERE `key` = ?', [$key], 'text');
    }

    public static function grouped(): array
    {
        $rows = rows('SELECT * FROM settings ORDER BY `group`, sort_order, id');
        $grouped = [];
        foreach ($rows as $row) {
            $grouped[$row['group']][] = $row;
        }
        return $grouped;
    }
}
