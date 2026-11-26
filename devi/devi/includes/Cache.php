<?php
/**
 * DEVI BANGLES — CACHE (simple file cache)
 * ----------------------------------------------------------------------------
 * The public site config API is assembled from the database, then cached to a
 * flat file for `ttl` seconds. This means 100s of concurrent visitors only
 * cause ONE database read every TTL window instead of one read per visitor.
 * Every CMS write purges the cache, so edits appear on the site immediately.
 * ----------------------------------------------------------------------------
 */

class Cache
{
    private string $dir;

    public function __construct(?string $dir = null)
    {
        $this->dir = $dir ?: dirname(__DIR__) . '/cache';
        if (!is_dir($this->dir)) {
            @mkdir($this->dir, 0775, true);
        }
    }

    private function path(string $key): string
    {
        return $this->dir . '/' . md5($key) . '.cache';
    }

    /**
     * Return cached value (decoded) or null when missing/expired.
     */
    public function get(string $key)
    {
        $file = $this->path($key);
        if (!is_file($file)) {
            return null;
        }
        $meta = @file_get_contents($file . '.meta');
        $expires = $meta !== false ? (int) $meta : 0;
        if ($expires > 0 && time() > $expires) {
            @unlink($file);
            @unlink($file . '.meta');
            return null;
        }
        $raw = @file_get_contents($file);
        if ($raw === false) {
            return null;
        }
        $data = json_decode($raw, true);
        return is_array($data) ? $data : null;
    }

    public function set(string $key, $value, int $ttlSeconds): void
    {
        $file = $this->path($key);
        @file_put_contents($file, json_encode($value), LOCK_EX);
        @file_put_contents($file . '.meta', (string) (time() + max(0, $ttlSeconds)), LOCK_EX);
        @chmod($file, 0664);
        @chmod($file . '.meta', 0664);
    }

    /**
     * Delete one key (or all keys when $key is null).
     */
    public function delete(?string $key = null): void
    {
        if ($key !== null) {
            foreach ([$this->path($key), $this->path($key) . '.meta'] as $f) {
                if (is_file($f)) @unlink($f);
            }
            return;
        }
        foreach (glob($this->dir . '/*.cache*') ?: [] as $f) {
            @unlink($f);
        }
    }
}
