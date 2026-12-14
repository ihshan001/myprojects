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

    /**
     * What is still the template's own text.
     *
     * The test is honest and cheap: has anybody edited this kind of thing yet?
     * `audit_log` records every save from the admin, so an entity with no audit
     * rows has not been touched since it was seeded — that is exactly the list
     * a new owner needs. The sample business details are checked by value
     * instead, because a phone number is only wrong if it is still the wrong
     * one, however many times somebody pressed save.
     */
    public static function demoRemaining(): array
    {
        $out = [];
        $untouched = static function (string $entity): int {
            return (int)scalar(
                'SELECT COUNT(*) FROM audit_log WHERE entity = ?', [$entity], 0
            );
        };

        // [table, audit entity, noun, why it matters, where to fix it].
        // The audit entity is the table name because that is what each save
        // action records — a mismatch here silently reports everything as
        // untouched, which is the kind of bug that hides itself.
        $checks = [
            ['packages', 'packages', 'package', 'Sample journeys, prices and photographs', 'admin/packages'],
            ['faqs', 'faqs', 'FAQ', 'Sample questions and answers', 'admin/content/faqs'],
            ['pages', 'pages', 'page heading', 'Sample headings and search-engine lines', 'admin/content/pages'],
            ['reviews', 'reviews', 'review', 'Sample testimonials — replace with real ones', 'admin/content/reviews'],
            ['policy_sections', 'policy_sections', 'policy section', 'Sample terms and cancellation wording', 'admin/content/policies'],
            ['package_hotels', 'hotels', 'hotel row', 'Sample hotels', 'admin/content/hotels'],
        ];
        foreach ($checks as [$table, $entity, $noun, $label, $link]) {
            if ($untouched($entity) > 0) {
                continue;
            }
            $count = (int)scalar('SELECT COUNT(*) FROM ' . $table, [], 0);
            if ($count > 0) {
                $out[] = [
                    $count . ' ' . $noun . ($count === 1 ? '' : 's') . ' not yet reviewed',
                    $label,
                    $link,
                ];
            }
        }

        // The sample business details, checked by value: a phone number is only
        // wrong if it is still the template's.
        $samples = [
            'phone' => '+94 77 123 4567',
            'email' => 'info@nuralharam.com',
            'address' => '128 Galle Road, Colombo 03',
            'licence' => 'SLTDA TA 2841',
        ];
        $unchanged = 0;
        foreach ($samples as $key => $sample) {
            if ((string)scalar('SELECT value FROM settings WHERE `key` = ?', [$key], '') === $sample) {
                $unchanged++;
            }
        }
        if ($unchanged > 0) {
            $out[] = [$unchanged . ' contact detail' . ($unchanged === 1 ? '' : 's') . ' still sample data',
                'Phone, email, address or licence number — a customer would ring these.', 'admin/settings'];
        }

        if (trim((string)scalar("SELECT value FROM settings WHERE `key` = 'notify_sms_to'", [], '')) === '') {
            $out[] = ['No mobile number for booking alerts', 'Bookings arrive by email only until a number is set.',
                'admin/settings'];
        }

        return $out;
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
