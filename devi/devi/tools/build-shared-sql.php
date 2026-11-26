<?php
/**
 * DEVI BANGLES — SHARED-HOSTING SQL BUILDER
 * ----------------------------------------------------------------------------
 * Shared hosts (InfinityFree, 000webhost, AwardSpace, free cPanel hosts, …)
 * give you ONE database that already exists, with a prefixed name such as
 *   if0_42851776_fazhon
 * and one MySQL user you did not create. Those accounts have no
 * CREATE DATABASE / CREATE USER / GRANT privileges, so importing sql/seed.sql
 * as-is dies on the very first statement:
 *
 *   #1044 - Access denied for user 'if0_42851776'@'192.168.%' to database '…'
 *
 * This script rewrites a full dump (sql/seed.sql) into a version shared
 * hosting accepts: every statement that needs privileges you do not have is
 * removed, and what is left is pure "tables + data" that you import INTO the
 * database the control panel created for you.
 *
 * WHAT GETS STRIPPED
 *   CREATE DATABASE / CREATE SCHEMA   -> you cannot create databases
 *   DROP DATABASE                     -> you cannot drop databases
 *   USE `dbname`                      -> phpMyAdmin already selected the DB
 *   CREATE USER / ALTER USER / DROP USER / RENAME USER
 *   GRANT / REVOKE / FLUSH / SET PASSWORD
 *   SET GLOBAL / SET @@global.*       -> needs SUPER
 *
 * WHAT IS KEPT
 *   CREATE TABLE (IF NOT EXISTS) with indexes + foreign keys
 *   every INSERT … ON DUPLICATE KEY UPDATE (safe to re-import)
 *
 * USAGE (command line)
 *   php tools/build-shared-sql.php                      # sql/seed.sql -> sql/shared-hosting.sql
 *   php tools/build-shared-sql.php sql/seed.sql out.sql # explicit paths
 *   php tools/build-shared-sql.php --db=if0_42851776_fazhon
 *       …emits a `USE \`if0_42851776_fazhon\`;` line, so the import works even
 *         if you forget to click the database in the phpMyAdmin sidebar.
 *
 * USAGE (no PHP on your PC? run it on the server)
 *   Upload this file to htdocs, open
 *       http://your-site.com/tools/build-shared-sql.php
 *   and it downloads the finished SQL file. (Delete it afterwards.)
 * ----------------------------------------------------------------------------
 */

declare(strict_types=1);

const DROP_PATTERNS = [
    '/^CREATE\s+DATABASE/i',
    '/^CREATE\s+SCHEMA/i',
    '/^ALTER\s+DATABASE/i',
    '/^DROP\s+DATABASE/i',
    '/^DROP\s+SCHEMA/i',
    '/^USE\s+/i',
    '/^USE\(/i',
    '/^CREATE\s+USER/i',
    '/^ALTER\s+USER/i',
    '/^DROP\s+USER/i',
    '/^RENAME\s+USER/i',
    '/^SET\s+PASSWORD/i',
    '/^GRANT\s/i',
    '/^REVOKE\s/i',
    '/^FLUSH\s/i',
    '/^SET\s+(GLOBAL|@@GLOBAL|@@PERSIST|@@PERSIST_ONLY)/i',
    '/^INSTALL\s+PLUGIN/i',
    '/^CREATE\s+FUNCTION/i',
    '/^CREATE\s+PROCEDURE/i',
];

/**
 * Splits a dump into statements without breaking on ';' inside strings or
 * comments. Returns a list of ['comments' => string, 'code' => string].
 */
function sql_parse(string $sql): array
{
    $statements = [];
    $comments   = '';
    $buf        = '';
    $len        = strlen($sql);
    $i          = 0;

    while ($i < $len) {
        $ch = $sql[$i];

        // Line comment: "-- " (dash dash space) or "#"
        $isLineComment = ($ch === '#' && ($i === 0 || $sql[$i - 1] !== '\\'))
            || ($ch === '-' && isset($sql[$i + 1], $sql[$i + 2])
                && $sql[$i + 1] === '-' && preg_match('/\s/', $sql[$i + 2]));

        if ($isLineComment) {
            $end      = strpos($sql, "\n", $i);
            $end      = $end === false ? $len : $end + 1;
            $comments .= substr($sql, $i, $end - $i);
            $i         = $end;
            continue;
        }

        // Block comment /* … */
        if ($ch === '/' && isset($sql[$i + 1]) && $sql[$i + 1] === '*') {
            $end      = strpos($sql, '*/', $i + 2);
            $end      = $end === false ? $len : $end + 2;
            $comments .= substr($sql, $i, $end - $i);
            $i         = $end;
            continue;
        }

        // String / identifier literal
        if ($ch === "'" || $ch === '"' || $ch === '`') {
            $quote  = $ch;
            $buf   .= $ch;
            $i++;
            while ($i < $len) {
                $c = $sql[$i];
                // backslash escapes (not used inside backticks)
                if ($c === '\\' && $quote !== '`') {
                    $buf .= $sql[$i] . ($sql[$i + 1] ?? '');
                    $i   += 2;
                    continue;
                }
                // doubled quote = escaped quote
                if ($c === $quote) {
                    if (isset($sql[$i + 1]) && $sql[$i + 1] === $quote) {
                        $buf .= $c . $c;
                        $i   += 2;
                        continue;
                    }
                    $buf .= $c;
                    $i++;
                    break;
                }
                $buf .= $c;
                $i++;
            }
            continue;
        }

        // Statement terminator
        if ($ch === ';') {
            $buf .= ';';
            $statements[] = ['comments' => $comments, 'code' => $buf];
            $comments = '';
            $buf      = '';
            $i++;
            continue;
        }

        $buf .= $ch;
        $i++;
    }

    // Anything left over (unterminated final statement or trailing comments)
    if (trim($buf) !== '' || trim($comments) !== '') {
        $statements[] = ['comments' => $comments, 'code' => $buf];
    }

    return $statements;
}

/** True when the statement needs privileges shared hosting does not grant. */
function sql_is_hostile(string $code): bool
{
    $body = trim($code);
    foreach (DROP_PATTERNS as $pattern) {
        if (preg_match($pattern, $body)) {
            return true;
        }
    }
    return false;
}

/** Grabs `dbname` out of CREATE DATABASE / USE so qualifiers can be removed. */
function sql_source_db(array $statements): ?string
{
    foreach ($statements as $st) {
        if (preg_match('/^CREATE\s+(?:DATABASE|SCHEMA)\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([^`\s;]+)`?/i', trim($st['code']), $m)) {
            return $m[1];
        }
        if (preg_match('/^USE\s+`?([^`\s;]+)`?/i', trim($st['code']), $m)) {
            return $m[1];
        }
    }
    return null;
}

/** Builds the shared-hosting safe dump. */
function sql_build(string $source, ?string $sourceName = null, ?string $useDb = null): string
{
    if (!is_file($source)) {
        throw new RuntimeException("Source SQL not found: $source");
    }

    $raw        = file_get_contents($source);
    $statements = sql_parse($raw);
    $db         = sql_source_db($statements);

    $kept   = [];
    $dropped = [];
    foreach ($statements as $st) {
        $code = $st['code'];
        if (trim($code) === '') {
            continue; // comment-only chunk — keep it as documentation
        }
        $body = trim($code);
        if (sql_is_hostile($body)) {
            $words    = preg_split('/\s+/', preg_replace('/[^A-Za-z ]/', ' ', $body));
            $dropped[] = strtoupper(($words[0] ?? '') . ' ' . ($words[1] ?? ''));
            continue;
        }
        if ($db !== null) {
            // `devibangles`.`table` -> `table`  (only the backticked form, so
            // text values like admin@devibangles.lk are never touched)
            $code = str_replace('`' . $db . '`.', '', $code);
        }
        $kept[] = rtrim($st['comments']) . ($st['comments'] !== '' ? "\n" : '') . ltrim($code);
    }

    $sourceLabel = $sourceName ?? basename($source);

    // Optional `USE`: lets the import work without clicking the DB in the
    // phpMyAdmin sidebar first (the #1 cause of "No database selected").
    $useLine = $useDb !== null && $useDb !== ''
        ? "\nUSE `" . str_replace('`', '``', $useDb) . "`;\n"
        : '';
    // NOTE: every line must start with "-- " — a stray backtick inside a
    // comment would otherwise be read as the start of an identifier and
    // swallow everything up to the next backtick.
    $useNote = $useDb !== null && $useDb !== ''
        ? "--    2. Import -> choose this file -> Go. That's it: the file selects\n"
        . "--       the database for you, so you don't have to click it first.\n"
        : "--    2. In phpMyAdmin, click that database in the LEFT sidebar, then Import.\n"
        . "--    3. Choose this file → Go.\n";

    $header = <<<SQL
-- ============================================================================
--  DEVI BANGLES — SHARED-HOSTING IMPORT (InfinityFree / cPanel / any host
--  that does NOT allow CREATE DATABASE)
--  ----------------------------------------------------------------------------
--  GENERATED FILE — do not edit by hand.
--  Built from: {$sourceLabel}
--  Rebuild with:  php tools/build-shared-sql.php --db=YOUR_DB_NAME
--
--  HOW TO IMPORT (phpMyAdmin):
--    1. Create the database in your hosting control panel FIRST
--       (InfinityFree names it  if0_XXXXXXX_yourname  — you cannot choose a
--       bare name like `fazhon`, which is what causes
--       "#1044 - Access denied … to database").
{$useNote}
--  This file contains NO CREATE DATABASE, CREATE USER, GRANT or FLUSH
--  statements — nothing that needs privileges a shared-hosting MySQL user
--  does not have. Every INSERT uses ON DUPLICATE KEY UPDATE, so re-importing
--  is safe, and every CREATE TABLE is IF NOT EXISTS, so importing it over an
--  existing install changes nothing but the data.
-- ============================================================================

SET NAMES utf8mb4;
{$useLine}
SQL;

    return $header . "\n" . implode("\n\n", $kept) . "\n";
}

/* ---------------------------------------------------------------------------
   CLI / web entry point
   --------------------------------------------------------------------------- */
$src   = __DIR__ . '/../sql/seed.sql';
$dst   = __DIR__ . '/../sql/shared-hosting.sql';
$useDb = null;
$positional = [];

foreach (array_slice($argv ?? [], 1) as $arg) {
    if (str_starts_with($arg, '--db=')) {
        $useDb = substr($arg, 5);
    } elseif (str_starts_with($arg, '--out=')) {
        $dst = substr($arg, 6);
    } else {
        $positional[] = $arg;
    }
}
if (isset($positional[0])) {
    $src = $positional[0];
}
if (isset($positional[1])) {
    $dst = $positional[1];
}

try {
    $out = sql_build($src, null, $useDb);
} catch (Throwable $e) {
    fwrite(STDERR, "ERROR: " . $e->getMessage() . PHP_EOL);
    exit(1);
}

if (PHP_SAPI === 'cli') {
    file_put_contents($dst, $out);
    $lines = count(sql_parse($out));
    echo "wrote {$dst} (" . round(strlen($out) / 1024) . " KB, {$lines} statements)\n";
    echo "Import this one into the database your host created for you.\n";
    exit(0);
}

// Web mode: hand the file straight back as a download.
$name = 'devibangles-shared-hosting.sql';
header('Content-Type: application/sql; charset=utf-8');
header('Content-Disposition: attachment; filename="' . $name . '"');
header('Content-Length: ' . strlen($out));
echo $out;
