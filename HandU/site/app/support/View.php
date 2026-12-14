<?php
/**
 * Views: plain PHP templates with a layout.
 *
 * Views never query the database. Everything they render is passed in, which is
 * what keeps the presentation layer swappable (PLAN-BUILD.md §2).
 */

declare(strict_types=1);

namespace App\Support;

final class View
{
    /** Data every layout can read, without each controller repeating it. */
    private static array $shared = [];

    /** Share one value across the next renders (e.g. which screen is open). */
    public static function share(string $key, mixed $value): void
    {
        self::$shared[$key] = $value;
    }

    /** Render a template and return its HTML. */
    public static function render(string $template, array $data = []): string
    {
        $file = nah_path('views/' . $template . '.php');
        if (!is_file($file)) {
            throw new \RuntimeException('Missing view: ' . $template);
        }
        extract($data, EXTR_SKIP);
        ob_start();
        try {
            require $file;
        } catch (\Throwable $e) {
            ob_end_clean();
            throw $e;
        }
        return (string)ob_get_clean();
    }

    /** Render a page inside the public layout and echo it. */
    public static function page(string $template, array $data = []): void
    {
        $data['content'] = self::render($template, $data);
        echo self::render('layout/public', $data);
    }

    /** Render a page inside the admin layout and echo it. */
    public static function admin(string $template, array $data = []): void
    {
        session_start_safe();
        // The controller resolves the signed-in user and passes it in. Trusting
        // a session copy here overwrote it with null whenever that key was not
        // set, which silently broke every "is this me?" comparison in the views.
        $data['user'] = $data['user'] ?? (\App\Data\Users::current() ?? []);
        $data['flash'] = flash();
        // Shared values lose to explicit ones: a controller that names its
        // screen is always right.
        $data += self::$shared;
        $data['content'] = self::render('admin/' . $template, $data);
        echo self::render('layout/admin', $data);
    }

    /** A partial, returned as a string so templates can compose. */
    public static function partial(string $template, array $data = []): string
    {
        return self::render('partials/' . $template, $data);
    }

    /** An escaped attribute list from an array. */
    public static function attrs(array $attrs): string
    {
        $out = [];
        foreach ($attrs as $key => $value) {
            if ($value === null || $value === false) {
                continue;
            }
            if ($value === true) {
                $out[] = e($key);
                continue;
            }
            $out[] = e($key) . '="' . e((string)$value) . '"';
        }
        return implode(' ', $out);
    }
}
