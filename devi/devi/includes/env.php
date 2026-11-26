<?php
/**
 * DEVI BANGLES — .env LOADER
 * ----------------------------------------------------------------------------
 * Loads configuration from a `.env` file (same folder as this script or the
 * project root) into PHP constants/defines. Anything not set in `.env` falls
 * back to the defaults defined in includes/db.php / includes/bootstrap.php.
 *
 * Copy `.env.example` to `.env` and edit to configure:
 *   DB_HOST, DB_NAME, DB_USER, DB_PASS   -> database connection
 *   AUTH_ENABLED                         -> true = login required, false = preview
 *   DEVI_CHECK_ENABLED                   -> allow public check.php diagnostics (keep false)
 *   ALLOWED_CMS_IPS                      -> comma-separated IPs allowed into the CMS
 *   ALLOWED_CMS_EMAILS                   -> comma-separated emails allowed to log in
 *   TRUSTED_PROXY_IPS                    -> proxy IPs/CIDRs allowed to set client-IP headers
 *   STORE_URL                            -> public store URL used by the CMS "View store" link
 * ----------------------------------------------------------------------------
 */

function env_load(?string $dir = null): void
{
    $dir = $dir ?: __DIR__;
    $file = $dir . '/.env';
    if (!is_file($file)) {
        $file = dirname($dir) . '/.env'; // project root fallback
    }
    if (!is_file($file)) {
        return;
    }
    $lines = file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || str_starts_with($line, ';')) {
            continue;
        }
        $eq = strpos($line, '=');
        if ($eq === false) {
            continue;
        }
        $key = trim(substr($line, 0, $eq));
        $val = trim(substr($line, $eq + 1));
        // strip optional surrounding quotes
        if (strlen($val) >= 2 && (($val[0] === '"' && $val[strlen($val) - 1] === '"') || ($val[0] === "'" && $val[strlen($val) - 1] === "'"))) {
            $val = substr($val, 1, -1);
        }
        if ($val === '') {
            continue;
        }
        switch ($key) {
            case 'DB_HOST':
            case 'DB_NAME':
            case 'DB_USER':
            case 'DB_PASS':
            case 'DB_CHARSET':
                if (!defined($key)) {
                    define($key, $val);
                }
                break;
            case 'AUTH_ENABLED':
                if (!defined('AUTH_ENABLED')) {
                    define('AUTH_ENABLED', in_array(strtolower($val), ['1', 'true', 'yes', 'on'], true));
                }
                break;
            case 'DEVI_CHECK_ENABLED':
                if (!defined('DEVI_CHECK_ENABLED')) {
                    define('DEVI_CHECK_ENABLED', in_array(strtolower($val), ['1', 'true', 'yes', 'on'], true));
                }
                break;
            case 'ALLOWED_CMS_IPS':
                if (!defined('ALLOWED_CMS_IPS')) {
                    define('ALLOWED_CMS_IPS', $val);
                }
                break;
            case 'ALLOWED_CMS_EMAILS':
                if (!defined('ALLOWED_CMS_EMAILS')) {
                    define('ALLOWED_CMS_EMAILS', $val);
                }
                break;
            case 'TRUSTED_PROXY_IPS':
                if (!defined('TRUSTED_PROXY_IPS')) {
                    define('TRUSTED_PROXY_IPS', $val);
                }
                break;
            case 'STORE_URL':
                if (!defined('STORE_URL')) {
                    define('STORE_URL', rtrim($val, '/'));
                }
                break;
        }
    }
}

env_load(__DIR__);

/** Match an IP against explicitly configured trusted proxy addresses/CIDRs. */
function trusted_proxy_ip(string $ip): bool
{
    if (!defined('TRUSTED_PROXY_IPS') || trim((string) TRUSTED_PROXY_IPS) === '') return false;
    $packedIp = @inet_pton($ip);
    if ($packedIp === false) return false;
    $entries = preg_split('/[\\s,;]+/', (string) TRUSTED_PROXY_IPS, -1, PREG_SPLIT_NO_EMPTY) ?: [];
    foreach ($entries as $entry) {
        $parts = explode('/', trim($entry), 2);
        $packedNetwork = @inet_pton($parts[0]);
        if ($packedNetwork === false || strlen($packedNetwork) !== strlen($packedIp)) continue;
        if (!isset($parts[1])) {
            if (hash_equals($packedNetwork, $packedIp)) return true;
            continue;
        }
        if (!ctype_digit($parts[1])) continue;
        $prefix = (int) $parts[1];
        $maxBits = strlen($packedIp) * 8;
        if ($prefix > $maxBits) continue;
        $wholeBytes = intdiv($prefix, 8);
        $remainingBits = $prefix % 8;
        if ($wholeBytes > 0 && substr($packedIp, 0, $wholeBytes) !== substr($packedNetwork, 0, $wholeBytes)) continue;
        if ($remainingBits > 0) {
            $mask = (0xff << (8 - $remainingBits)) & 0xff;
            if ((ord($packedIp[$wholeBytes]) & $mask) !== (ord($packedNetwork[$wholeBytes]) & $mask)) continue;
        }
        return true;
    }
    return false;
}
