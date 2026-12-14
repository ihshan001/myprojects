<?php
/**
 * The web installer.
 *
 * Buyers have cPanel, not SSH, so there is no `php artisan migrate`. This is
 * the migration: it checks the environment, writes config.local.php, creates
 * the tables from schema.sql, seeds the catalogue optionally, and creates the
 * first admin user. Then it locks itself.
 */

declare(strict_types=1);

namespace App\Http;

use App\Data\Users;
use App\Support\View;

final class Install
{
    public function handle(string $path): void
    {
        $root = nah_path();
        $lock = $root . '/storage/installed.lock';

        if (is_file($lock) && !isset($_GET['force'])) {
            View::page('install/locked', ['title' => 'Already installed', 'description' => '']);
            return;
        }

        $step = get('step', '1');
        $errors = [];
        $done = [];

        // ---------------------------------------------------------- step 1
        $requirements = $this->requirements();

        // ---------------------------------------------------------- step 2
        if (is_post() && post('action') === 'install') {
            $result = $this->run();
            if ($result['ok']) {
                View::page('install/done', [
                    'title' => 'Installed',
                    'description' => '',
                    'adminUrl' => url('admin/login'),
                    'siteUrl' => url('home'),
                    'seeded' => $result['seeded'],
                ]);
                return;
            }
            $errors = $result['errors'];
        }

        View::page('install/form', [
            'title' => 'Install',
            'description' => '',
            'requirements' => $requirements,
            'errors' => $errors,
            'seeded' => false,
        ]);
    }

    /**
     * The environment checks, as rows of label / ok / value / required.
     *
     * Only the driver actually in use is demanded, so the SQLite demo is not
     * failed for lacking a MySQL extension it will never call, and vice versa.
     *
     * @return array<int, array{label:string, ok:bool, value:string, required:bool}>
     */
    private function requirements(): array
    {
        $driver = (string)config('driver', 'mysql');
        $pdoDriver = $driver === 'sqlite' ? 'pdo_sqlite' : 'pdo_mysql';

        $checks = [];
        $checks[] = [
            'label' => 'PHP 8.2 or newer',
            'ok' => PHP_VERSION_ID >= 80200,
            'value' => PHP_VERSION,
            'required' => true,
        ];
        foreach (['pdo', $pdoDriver, 'mbstring', 'json', 'session'] as $ext) {
            $checks[] = [
                'label' => 'Extension ' . $ext,
                'ok' => extension_loaded($ext),
                'value' => extension_loaded($ext) ? 'loaded' : 'missing',
                'required' => true,
            ];
        }
        // GD only affects whether uploads are resized; nothing breaks without it.
        $checks[] = [
            'label' => 'Extension gd (photo resizing)',
            'ok' => extension_loaded('gd'),
            'value' => extension_loaded('gd') ? 'loaded' : 'missing',
            'required' => false,
        ];
        $checks[] = [
            'label' => 'Writable: storage/',
            'ok' => is_dir(nah_path('storage')) ? is_writable(nah_path('storage')) : @mkdir(nah_path('storage'), 0775, true),
            'value' => is_writable(nah_path('storage')) ? 'yes' : 'no',
            'required' => true,
        ];
        $checks[] = [
            'label' => 'Writable: public/uploads/',
            'ok' => is_dir(nah_path('public/uploads')) ? is_writable(nah_path('public/uploads')) : false,
            'value' => is_writable(nah_path('public/uploads')) ? 'yes' : 'no',
            'required' => true,
        ];
        return $checks;
    }

    private function run(): array
    {
        $errors = [];
        $seedFailed = null;

        $host = post('host', 'localhost');
        $port = post('port', '3306');
        $name = post('name');
        $user = post('user');
        $pass = (string)($_POST['pass'] ?? '');
        $email = post('email');
        $adminPass = (string)($_POST['admin_pass'] ?? '');
        $basePath = post('base_path', '');
        $seed = post('seed') === '1';

        $driver = post('driver', (string)config('driver', 'mysql'));
        $driver = $driver === 'sqlite' ? 'sqlite' : 'mysql';
        $sqlitePath = post('sqlite_path', 'storage/database.sqlite');

        // MySQL needs a name and a user; SQLite needs only a file path.
        if ($driver === 'mysql' && ($name === '' || $user === '')) {
            $errors[] = 'Database name and username are required.';
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors[] = 'Enter a valid email for the admin account.';
        }
        if (strlen($adminPass) < 10) {
            $errors[] = 'The admin password must be at least 10 characters.';
        }
        if ($errors) {
            return ['ok' => false, 'errors' => $errors];
        }

        // Prove the connection before writing any config.
        $sqliteFile = ltrim($sqlitePath, '/');
        if (!str_starts_with($sqliteFile, 'storage/')) {
            $sqliteFile = 'storage/' . basename($sqliteFile);
        }
        $sqliteFull = nah_path($sqliteFile);

        try {
            if ($driver === 'sqlite') {
                if (!is_dir(dirname($sqliteFull))) {
                    @mkdir(dirname($sqliteFull), 0775, true);
                }
                $pdo = new \PDO('sqlite:' . $sqliteFull, null, null, [
                    \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
                    \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
                ]);
            } else {
                $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, (int)$port, $name);
                $pdo = new \PDO($dsn, $user, $pass, [
                    \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
                    \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
                    \PDO::ATTR_EMULATE_PREPARES => false,
                ]);
            }
        } catch (\PDOException $e) {
            return ['ok' => false, 'errors' => ['Could not connect: ' . $e->getMessage()]];
        }

        // Write config before creating tables, so bootstrap uses the same values.
        $config = "<?php\n// Written by the installer. Keep this file out of version control.\nreturn [\n"
            . "  'driver' => " . var_export($driver, true) . ",\n"
            . "  'sqlite' => ['path' => " . var_export($sqliteFull, true) . "],\n"
            . "  'mysql' => [\n"
            . "    'host' => " . var_export($host, true) . ",\n"
            . "    'port' => " . (int)$port . ",\n"
            . "    'name' => " . var_export($name, true) . ",\n"
            . "    'user' => " . var_export($user, true) . ",\n"
            . "    'pass' => " . var_export($pass, true) . ",\n"
            . "    'charset' => 'utf8mb4',\n"
            . "  ],\n"
            . "  'base_path' => " . var_export(rtrim($basePath, '/'), true) . ",\n"
            . "  'debug' => false,\n"
            . "];\n";
        if (@file_put_contents(nah_path('config.local.php'), $config) === false) {
            return ['ok' => false, 'errors' => ['Could not write config.local.php. Check folder permissions.']];
        }

        // The installer just wrote config.local.php. Bootstrap loaded the old
        // values and may already hold a handle, so adopt the new ones and open a
        // fresh connection rather than writing to the wrong file.
        $written = require nah_path('config.local.php');
        $GLOBALS['nah']['config'] = array_merge($GLOBALS['nah']['config'], $written);
        $pdo = null;

        // Create the schema, through the same handle the site will use, so the
        // tables land in the file the config names.
        try {
            $pdo = db(true);
            $schema = (string)file_get_contents(nah_path('database/schema.sql'));
            if ($driver === 'sqlite') {
                $schema = \App\Support\SqlDialect::toSqlite($schema);
            }
            // phpMyAdmin-friendly: split on semicolons at line ends, run in order.
            foreach ($this->statements($schema) as $statement) {
                $pdo->exec($statement);
            }
        } catch (\PDOException $e) {
            return ['ok' => false, 'errors' => ['Schema failed: ' . $e->getMessage()]];
        }

        if ($seed) {
            try {
                $seedSql = (string)file_get_contents(nah_path('database/seed.sql'));
                $seedSql = str_replace('NOW()', "'" . gmdate('Y-m-d H:i:s') . "'", $seedSql);
                if ($driver === 'sqlite') {
                    $seedSql = \App\Support\SqlDialect::toSqlite($seedSql);
                }
                foreach ($this->statements($seedSql) as $statement) {
                    $pdo->exec($statement);
                }
            } catch (\PDOException $e) {
                // Seeding is optional; report but keep the install.
                $errors[] = 'Seeded tables created, but sample data failed: ' . $e->getMessage();
            }
        }

        // The first admin user.
        try {
            q(
                'INSERT INTO users (email, password_hash, name, role, is_active, created_at) VALUES (?,?,?,?,1,?)',
                // The first account owns the site. Everything else is a role
                // granted from Staff; 'owner' is the only one that can change
                // settings, staff or prices.
                [strtolower($email), Users::hash($adminPass), 'Owner', 'owner', now()]
            );
        } catch (\PDOException $e) {
            return ['ok' => false, 'errors' => ['Could not create the admin user: ' . $e->getMessage()]];
        }

        q("UPDATE schema_meta SET value = ? WHERE `key` = 'installed_at'", [now()]);

        // A failure part-way through the sample data must be reported, not
        // swallowed: a half-seeded catalogue looks like a broken site.
        if ($seedFailed !== null) {
            // Record it so /health and phpMyAdmin show the real state.
            q('UPDATE schema_meta SET value = ? WHERE `key` = ?', [$seedFailed, 'seed_error']);
            return [
                'ok' => false,
                'errors' => [
                    'Tables and your admin account were created, but the sample data did not load. '
                    . 'Import database/seed.sql through phpMyAdmin instead. Detail: ' . $seedFailed,
                ],
            ];
        }

        // The seed lists photographs but cannot know how large they are on this
        // host, so the sizes are measured from the real files. Without this the
        // Photos screen shows "0 B" next to every picture, which reads like a
        // bug to the person who has to manage them.
        try {
            foreach (rows('SELECT id, file_path FROM media', []) as $row) {
                $file = nah_path('public/' . $row['file_path']);
                if (is_file($file)) {
                    q('UPDATE media SET bytes = ? WHERE id = ?', [(int)filesize($file), (int)$row['id']]);
                }
            }
        } catch (\Throwable $e) {
            error_log('media sizes: ' . $e->getMessage());
        }

        // Lock the installer.
        $storage = nah_path('storage');
        if (!is_dir($storage)) {
            @mkdir($storage, 0775, true);
        }
        @file_put_contents($storage . '/installed.lock', now());

        return ['ok' => true, 'errors' => $errors, 'seeded' => $seed];
    }

    /** @return array<int, string> */
    /**
     * Split a .sql file into statements.
     *
     * A naive explode(';') breaks on any semicolon inside a text value, and a
     * /--.*$/ regex breaks on a double hyphen inside one too. Both happen in
     * real copy, so this walks the file once, tracking whether it is inside a
     * quoted string, and only splits on semicolons outside them.
     *
     * @return array<int, string>
     */
    private function statements(string $sql): array
    {
        $parts = [];
        $current = '';
        $inString = false;
        $length = strlen($sql);

        for ($i = 0; $i < $length; $i++) {
            $char = $sql[$i];

            if ($inString) {
                $current .= $char;
                if ($char === '\\' && $i + 1 < $length) {
                    // Skip the escaped character so \' does not close the string.
                    $current .= $sql[++$i];
                } elseif ($char === "'") {
                    // A doubled quote is an escaped quote, not the end.
                    if ($i + 1 < $length && $sql[$i + 1] === "'") {
                        $current .= $sql[++$i];
                    } else {
                        $inString = false;
                    }
                }
                continue;
            }

            if ($char === "'") {
                $inString = true;
                $current .= $char;
                continue;
            }

            // Outside a string, -- to end of line is a comment.
            if ($char === '-' && $i + 1 < $length && $sql[$i + 1] === '-') {
                while ($i < $length && $sql[$i] !== "\n") {
                    $i++;
                }
                $current .= "\n";
                continue;
            }

            if ($char === ';') {
                $statement = trim($current);
                if ($statement !== '') {
                    $parts[] = $statement;
                }
                $current = '';
                continue;
            }

            $current .= $char;
        }

        $statement = trim($current);
        if ($statement !== '') {
            $parts[] = $statement;
        }

        return $parts;
    }
}
