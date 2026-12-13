<?php
/**
 * Shared presentation pieces.
 *
 * These reproduce the original lit-html helpers byte for byte, including class
 * names and the `ui-icon` wrapper, because the stylesheet and motion engine key
 * off them. Nothing here queries the database.
 */

declare(strict_types=1);

use App\Support\Icons;
use App\Support\Media;
use App\Support\Settings;

/** An icon, by name. */
function icon(string $name, int $size = 20, bool $fill = false): string
{
    return Icons::svg($name, $size, $fill);
}

/**
 * Button markup.
 *
 * Mirrors ui.js button(): the tag, the variant/​size classes, and the icon
 * slots before and after the label.
 */
function button(string $label, array $options = []): string
{
    $variant = (int)($options['variant'] ?? 1);
    $size = $options['size'] ?? 'md';
    $href = $options['href'] ?? null;
    $before = $options['before'] ?? '';
    $after = $options['after'] ?? '';
    $type = $options['type'] ?? 'button';
    $disabled = !empty($options['disabled']);
    $block = !empty($options['block']);
    $newTab = !empty($options['newTab']);
    $extra = $options['extra'] ?? '';
    $iconSize = $size === 'sm' ? 16 : 19;

    $classes = trim(sprintf('btn btn-%d btn-%s %s %s', $variant, $size, $block ? 'btn-block' : '', $extra));
    $inner = ($before !== '' ? icon($before, $iconSize) : '')
        . '<span>' . e($label) . '</span>'
        . ($after !== '' ? icon($after, $iconSize) : '');

    if ($href !== null) {
        $target = $newTab ? ' target="_blank" rel="noopener noreferrer"' : '';
        return '<a class="' . e($classes) . '" href="' . e($href) . '"' . $target . '>' . $inner . '</a>';
    }
    $attrs = $disabled ? ' disabled' : '';
    return '<button class="' . e($classes) . '" type="' . e($type) . '"' . $attrs . '>' . $inner . '</button>';
}

/** A circular icon button. */
function iconButton(string $name, string $label, array $options = []): string
{
    $variant = (int)($options['variant'] ?? 1);
    $size = (int)($options['size'] ?? 21);
    $href = $options['href'] ?? null;
    $extra = $options['extra'] ?? '';
    $classes = trim(sprintf('icon-btn icon-btn-%d %s', $variant, $extra));
    $inner = icon($name, $size);

    if ($href !== null) {
        $attrs = '';
        foreach (['target', 'rel'] as $key) {
            if (isset($options[$key])) {
                $attrs .= ' ' . $key . '="' . e((string)$options[$key]) . '"';
            }
        }
        return '<a class="' . e($classes) . '" aria-label="' . e($label) . '" title="' . e($label)
            . '" href="' . e($href) . '"' . $attrs . '>' . $inner . '</a>';
    }
    return '<button type="button" class="' . e($classes) . '" aria-label="' . e($label)
        . '" title="' . e($label) . '">' . $inner . '</button>';
}

/** A small icon tile. */
function tile(string $glyph, int $variant = 1, int $size = 24): string
{
    return '<span class="tile tile-' . $variant . '">' . icon($glyph, $size) . '</span>';
}

/**
 * The brand lockup. The name and tagline come from settings, so a resold
 * install is rebranded by editing two rows.
 */
function logo(string $variant = 'day'): string
{
    return '<div class="brand brand-' . e($variant) . '">'
        . '<img src="' . e(url('emblem.svg')) . '" width="70" height="70" alt="">'
        . '<span>' . e(setting('company_name', 'Nur Al-Haram')) . '</span>'
        . '<small>' . e(setting('company_tagline', 'Hajj &amp; Umrah')) . '</small>'
        . '</div>';
}

/** The decorative divider used under the splash and section heads. */
function ornament(): string
{
    return '<svg class="ornament" aria-hidden="true" viewBox="0 0 144 28" fill="none" stroke="currentColor">'
        . '<path d="M0 14h42m60 0h42M49 14h8m30 0h8"/>'
        . '<path d="m43 14 3-3 3 3-3 3zm52 0 3-3 3 3-3 3Z" fill="currentColor"/>'
        . '<path d="M72 1.5c3.1 4 4 5.4 9 3.5-.9 5 .5 6 3.5 9-3.7 2.4-4.6 5.7-3.5 9-5.1-1.2-6-.1-9 3.5-3-3.6-3.9-4.7-9-3.5 1.1-3.3.2-6.6-3.5-9 3-3 4.4-4 3.5-9 5 1.9 5.9.5 9-3.5Z"/>'
        . '<path d="m72 5 2 5 5-3-3 5 5 2-5 2 3 5-5-3-2 5-2-5-5 3 3-5-5-2 5-2-3-5 5 3Z" fill="currentColor" stroke="none"/>'
        . '</svg>';
}

/** A photograph by media slug. */
function photo(string $slug, string $alt = '', bool $small = false): string
{
    return Media::img($slug, ['alt' => $alt, 'thumb' => $small, 'class' => 'cover']);
}

/** The "go and see the rest" link. */
function actionLink(string $label, string $href): string
{
    return '<a class="action-link" href="' . e(url($href)) . '"><span>' . e($label) . '</span><i>'
        . icon('ArrowRight', 14) . '</i></a>';
}

/** Accordion items from [question, answer] pairs. */
function accordions(array $items, string $group, bool $firstOpen = false): string
{
    $out = '<div class="accordion">';
    foreach ($items as $i => $item) {
        // Accepts rows from the faqs table and plain [question, answer] pairs.
        if (is_array($item)) {
            $question = $item['question'] ?? $item[0] ?? '';
            $answer = $item['answer'] ?? $item[1] ?? '';
        } else {
            $question = (string)$item;
            $answer = '';
        }
        $open = $firstOpen && $i === 0 ? ' open' : '';
        $out .= '<details name="' . e($group) . '"' . $open . '>'
            . '<summary>' . e($question) . icon('ChevronRight', 17) . '</summary>'
            . '<p>' . e($answer) . '</p></details>';
    }
    return $out . '</div>';
}

/** Segmented control. */
function segments(string $label, array $options, string $selected, int $variant = 1): string
{
    $out = '<div class="segments segments-' . $variant . '" role="group" aria-label="' . e($label) . '">';
    foreach ($options as $option) {
        $pressed = $option === $selected ? 'true' : 'false';
        $out .= '<button type="button" aria-pressed="' . $pressed . '">' . e($option) . '</button>';
    }
    return $out . '</div>';
}

/** The small section label: gold rule, then spaced capitals. */
function eyebrow(string $label, string $extra = ''): string
{
    return '<p class="h-eyebrow ' . e($extra) . '"><i aria-hidden="true"></i>' . e($label) . '</p>';
}

/** A checked list. */
function checklist(array $items): string
{
    $out = '<ul class="checklist">';
    foreach ($items as $item) {
        $out .= '<li>' . icon('Check', 17) . e($item) . '</li>';
    }
    return $out . '</ul>';
}

function badge(string $label, int $variant = 1, string $glyph = ''): string
{
    return '<span class="badge badge-' . $variant . '">' . ($glyph !== '' ? icon($glyph, 14) : '') . e($label) . '</span>';
}

/** A WhatsApp chat link built from settings and the current page. */
function chatUrl(string $context = ''): string
{
    $number = setting('whatsapp', '94771234567');
    $message = setting('opening_message', '');
    if ($ctx = $context) {
        $message = $message === '' ? $ctx : $message . "\n\n" . $ctx;
    }
    return 'https://wa.me/' . rawurlencode($number) . ($message !== '' ? '?text=' . rawurlencode($message) : '');
}

function phoneUrl(): string
{
    return 'tel:' . setting('phone_e164', setting('phone', ''));
}

/** Format a Y-m-d date as "27 December 2026". */
function dateLabel(string $iso): string
{
    return date('j F Y', strtotime($iso . ' UTC'));
}

/** "27 Dec 2026" — used where space is tight. */
function shortDate(string $iso): string
{
    return date('j M Y', strtotime($iso . ' UTC'));
}

/** Add days to a Y-m-d date and return Y-m-d. */
function addDays(string $iso, int $days): string
{
    return date('Y-m-d', strtotime($iso . ' UTC') + $days * 86400);
}

/** "1 December – 12 December 2026" style trip span. */
function tripSpan(string $depart, int $days): string
{
    return shortDate($depart) . ' – ' . shortDate(addDays($depart, $days - 1));
}

/**
 * A month and year from an ISO date, e.g. "December 2026".
 *
 * The desktop home names each package by month rather than by date, so this is
 * the one date helper the wide tree needs that the phone sheets do not.
 */
function monthLabel(string $iso): string
{
    $time = strtotime($iso);
    return $time ? date('F Y', $time) : '';
}
