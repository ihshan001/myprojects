<?php
/**
 * Content: pages, FAQs, gallery, policies and the small copy blocks.
 *
 * All of it is rows now. The office edits these in the admin.
 */

declare(strict_types=1);

namespace App\Data;

final class Content
{
    public static function page(string $slug): ?array
    {
        return row('SELECT * FROM pages WHERE slug = ? AND is_published = 1', [$slug]);
    }

    public static function pages(): array
    {
        return rows('SELECT * FROM pages ORDER BY slug');
    }

    public static function faqs(bool $publishedOnly = true): array
    {
        $sql = 'SELECT * FROM faqs';
        if ($publishedOnly) {
            $sql .= ' WHERE is_published = 1';
        }
        return rows($sql . ' ORDER BY sort_order, id');
    }

    /** The FAQs that appear on the home screen. */
    public static function homeFaqs(int $limit = 5): array
    {
        return rows(
            'SELECT * FROM faqs WHERE is_published = 1 AND show_on_home = 1 ORDER BY sort_order, id LIMIT '
            . max(1, $limit)
        );
    }

    public static function benefits(): array
    {
        return rows('SELECT * FROM benefits ORDER BY sort_order, id');
    }

    public static function credentials(): array
    {
        return rows('SELECT * FROM credentials ORDER BY sort_order, id');
    }

    public static function reasons(): array
    {
        return rows('SELECT * FROM reasons ORDER BY sort_order, id');
    }

    public static function howSteps(): array
    {
        return rows('SELECT * FROM how_steps ORDER BY sort_order, id');
    }

    public static function reviews(bool $publishedOnly = true): array
    {
        $sql = 'SELECT * FROM reviews';
        if ($publishedOnly) {
            $sql .= ' WHERE is_published = 1';
        }
        return rows($sql . ' ORDER BY sort_order, id');
    }

    /** Gallery photos, optionally for one category. */
    public static function gallery(string $category = ''): array
    {
        if ($category === '') {
            return rows('SELECT * FROM media WHERE category <> "" ORDER BY sort_order, id');
        }
        return rows('SELECT * FROM media WHERE category = ? ORDER BY sort_order, id', [$category]);
    }

    /** The six used on the home screen: everything except group photos. */
    public static function homeGallery(int $limit = 6): array
    {
        return rows(
            'SELECT * FROM media WHERE category <> "" AND category <> "Our Groups" ORDER BY sort_order, id LIMIT '
            . max(1, $limit)
        );
    }

    public static function galleryCategories(): array
    {
        $rows = rows('SELECT DISTINCT category FROM media WHERE category <> "" ORDER BY category');
        $order = ['Makkah' => 0, 'Madinah' => 1, 'Our Groups' => 2];
        $categories = array_column($rows, 'category');
        usort($categories, fn($a, $b) => ($order[$a] ?? 99) <=> ($order[$b] ?? 99));
        return array_values($categories);
    }

    public static function policy(string $name): ?array
    {
        if (!in_array($name, ['terms', 'privacy'], true)) {
            return null;
        }
        $page = self::page($name);
        $sections = rows(
            'SELECT * FROM policy_sections WHERE policy = ? ORDER BY sort_order, id',
            [$name]
        );
        if (!$page && !$sections) {
            return null;
        }
        return [
            'title' => $page['title'] ?? ucfirst($name),
            'intro' => $page['intro'] ?? '',
            'items' => $sections,
        ];
    }
}
