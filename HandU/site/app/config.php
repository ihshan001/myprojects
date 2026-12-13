<?php
/**
 * Configuration.
 *
 * The installer writes site/config.local.php with the database credentials and
 * a base_path. Nothing secret lives in this file, so it is safe to ship.
 *
 * Two database modes:
 *   mysql  — production on cPanel
 *   sqlite — the browser showroom demo (see PLAN-BUILD.md §3)
 *
 * The SQL layer targets the subset both accept, so this is the only place the
 * difference is visible.
 */

return [
    // 'mysql' or 'sqlite'
    'driver' => 'mysql',

    'mysql' => [
        'host'    => 'localhost',
        'port'    => 3306,
        'name'    => 'nuralharam',
        'user'    => 'root',
        'pass'    => '',
        'charset' => 'utf8mb4',
    ],

    // Used by the showroom demo only.
    'sqlite' => [
        'path' => __DIR__ . '/../storage/demo.sqlite',
    ],

    /**
     * Where the site is mounted.
     *
     * '' means the root of a domain. '/demo' means it lives in a subfolder.
     * The built front end uses root-absolute asset paths, so this is what stops
     * the site 404-ing every image when it is installed in a subdirectory —
     * the portability bug found in PLAN-BACKEND.md §4.
     */
    'base_path' => '',

    // Seconds a submitted request holds seats before the cron releases them.
    'hold_hours' => 24,

    // Where uploaded photos are written (relative to public/).
    'upload_dir' => 'uploads',
    'upload_max_bytes' => 4 * 1024 * 1024,

    // Show detailed errors. Must be false in production.
    'debug' => false,

    'timezone' => 'Asia/Colombo',
];
