<?php
/**
 * Media: photographs as database rows, never as paths in code.
 *
 * Templates ask for a slug ('makkah-hero'); this resolves it to a URL with the
 * base path applied, and falls back safely if a row is missing.
 */

declare(strict_types=1);

namespace App\Support;

final class Media
{
    private static ?array $bySlug = null;

    public static function all(): array
    {
        if (self::$bySlug !== null) {
            return self::$bySlug;
        }
        $map = [];
        try {
            foreach (rows('SELECT * FROM media ORDER BY sort_order, id') as $row) {
                $map[$row['slug']] = $row;
            }
        } catch (\Throwable $e) {
            error_log('media load failed: ' . $e->getMessage());
        }
        self::$bySlug = $map;
        return $map;
    }

    public static function find(string $slug): ?array
    {
        return self::all()[$slug] ?? null;
    }

    /** URL for a media slug, honouring base_path. */
    public static function url(string $slug, bool $thumb = false): string
    {
        $item = self::find($slug);
        if ($item === null) {
            return url('images/' . $slug . '.webp');
        }
        $path = $thumb && $item['thumb_path'] !== '' ? $item['thumb_path'] : $item['file_path'];
        return url($path);
    }

    public static function alt(string $slug, string $fallback = ''): string
    {
        return self::find($slug)['alt'] ?? $fallback;
    }

    /** An <img> for a slug. Templates use this instead of writing paths. */
    public static function img(
        string $slug,
        array $options = []
    ): string {
        $alt = $options['alt'] ?? self::alt($slug);
        $class = $options['class'] ?? 'cover';
        $thumb = (bool)($options['thumb'] ?? false);
        $lazy = $options['loading'] ?? 'lazy';
        $priority = !empty($options['priority']);
        $extra = $options['extra'] ?? '';

        $attrs = [
            'class="' . e($class) . '"',
            'src="' . e(self::url($slug, $thumb)) . '"',
            'alt="' . e($alt) . '"',
        ];
        if ($priority) {
            $attrs[] = 'fetchpriority="high"';
        } else {
            $attrs[] = 'loading="' . e($lazy) . '"';
        }
        if ($extra !== '') {
            $attrs[] = $extra;
        }
        return '<img ' . implode(' ', $attrs) . '>';
    }

    /** Drop the cache after an edit. */
    public static function forget(): void
    {
        self::$bySlug = null;
    }

    /** Gallery rows for a category, in display order. */
    public static function gallery(string $category = ''): array
    {
        if ($category === '') {
            return rows('SELECT * FROM media WHERE category <> "" ORDER BY sort_order, id');
        }
        return rows('SELECT * FROM media WHERE category = ? ORDER BY sort_order, id', [$category]);
    }
}
