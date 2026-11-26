<?php
/**
 * DEVI BANGLES — CMS LOGIN
 */
require_once dirname(__DIR__) . '/includes/bootstrap.php';

$db = db();
$auth = new Auth($db);

// Optional IP whitelist: if configured (.env or CMS Settings), only those IPs
// may even open the login page.
if (!cms_ip_allowed()) {
    $shopName = site_settings()['shop']['name'] ?? 'Shop';
    http_response_code(403);
    ?><!DOCTYPE html>
    <html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Access restricted — <?= e($shopName) ?> CMS</title>
    <link rel="stylesheet" href="css/admin.css?v=<?= time() ?>"></head>
    <body class="login-body"><main class="login-wrap"><div class="login-card">
      <div class="login-brand"><span class="login-monogram">DB</span>
        <h1><?= e($shopName) ?></h1><p>Content Management Portal</p></div>
      <div class="alert alert-error" role="alert">This CMS is restricted to allowed IP addresses. Contact the administrator if you should have access.</div>
      <p class="login-back"><a href="<?= e(STORE_URL) ?>">← Back to the store</a></p>
    </div></main></body></html><?php
    exit;
}

// Tiny debug logger — helps diagnose cookie/session issues when the CMS is
// embedded in a preview iframe. Writes to logs/login-debug.log (writable by
// web root, and not the snapshot-excluded cache dir).
function dbg_log(string $msg): void
{
    try {
        $dir = dirname(__DIR__) . '/logs';
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        @file_put_contents(
            $dir . '/login-debug.log',
            date('Y-m-d H:i:s') . ' | ' . $_SERVER['REMOTE_ADDR'] . ' | ' . $msg . PHP_EOL,
            FILE_APPEND | LOCK_EX
        );
    } catch (Throwable $e) {
        /* never break the login page for logging */
    }
}

// Already logged in? Straight to the dashboard.
if ($auth->isLoggedIn()) {
    header('Location: dashboard.php');
    exit;
}

$error = '';
$showLogin = true;
$diag = [
    'https'          => Auth::detectsHttps(),
    'cookie_attempt' => '',
    'cookie_back'    => null,
];

// Handle form POST
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $settings = site_settings();
    $rl = new RateLimiter($db, $settings);

    $sessionCookieBack = isset($_COOKIE[session_name()]);
    $diag['cookie_back'] = $sessionCookieBack;
    dbg_log('POST login | host=' . ($_SERVER['HTTP_HOST'] ?? '') . ' | https=' . (Auth::detectsHttps() ? 'yes' : 'no')
        . ' | session_cookie_back=' . ($sessionCookieBack ? 'yes' : 'NO')
        . ' | fwd_proto=' . ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') . ' | ua=' . substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 60));

    if ($rl->isBlocked()) {
        $error = 'Access blocked from this connection.';
        $showLogin = false;
        dbg_log('-> blocked IP');
    } elseif (!$sessionCookieBack) {
        // The session cookie set on the GET that rendered the form did not come
        // back — sessions cannot work without cookies. This most often happens
        // when the CMS is embedded in a cross-site iframe (preview pane) that
        // blocks cookies.
        $error = 'The session cookie did not reach the server, so the CMS cannot log you in. '
               . 'Enable cookies for this site, or open this CMS link in a NEW TAB '
               . '(top-right "open in new tab" / copy the link to a normal browser tab) and log in there. '
               . 'If you use a privacy browser, allow cookies for this site.';
        dbg_log('-> session cookie missing (embedded/cross-site context likely)');
    } else {
        // Friendly rate limiting — show a readable message instead of raw JSON.
        $rlRes = $rl->consume('login', 'login-ip:' . $rl->clientIp());
        if (!$rlRes['allowed']) {
            $error = 'Too many login attempts. Please wait about ' . $rlRes['retryAfter']
                   . ' seconds and try again (the limit refills gradually).';
            dbg_log('-> rate limited, retry after ' . $rlRes['retryAfter'] . 's');
        } else {
            $u = trim((string) ($_POST['username'] ?? ''));
            $p = (string) ($_POST['password'] ?? '');
            if ($u === '' || $p === '') {
                $error = 'Enter your username and password.';
                dbg_log('-> empty fields');
            } else {
                $res = $auth->login($u, $p);
                if ($res['ok']) {
                    dbg_log('-> LOGIN OK (' . $res['user']['role'] . ')');
                    header('Location: dashboard.php');
                    exit;
                }
                $error = $res['error'];
                dbg_log('-> bad credentials');
            }
        }
    }
} else {
    $diag['cookie_attempt'] = isset($_COOKIE[session_name()]) ? 'present' : 'absent';
    dbg_log('GET login | host=' . ($_SERVER['HTTP_HOST'] ?? '') . ' | https=' . (Auth::detectsHttps() ? 'yes' : 'no')
        . ' | session_cookie=' . $diag['cookie_attempt']
        . ' | fwd_proto=' . ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') . ' | ua=' . substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 60));
}

// Flash notice when the dashboard bounced back (session cookie not sticking).
if (($_GET['notice'] ?? '') === 'session') {
    $error = 'Your login did not stick — the browser did not keep the session cookie. '
           . 'Enable cookies for this site (or open this CMS link in a new tab) and log in again.';
    dbg_log('-> bounced back from dashboard (session lost)');
}

$shopName = site_settings()['shop']['name'] ?? 'Devi Bangles';
$diagJson = json_encode($diag);
?><!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Sign in — <?= e($shopName) ?> CMS</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='30' fill='%23d4af37'/%3E%3Ctext x='32' y='42' font-family='Georgia,serif' font-size='26' font-weight='700' fill='%23fff' text-anchor='middle'%3EDB%3C/text%3E%3C/svg%3E">
<link rel="stylesheet" href="css/admin.css?v=6">
</head>
<body class="login-body">
  <main class="login-wrap">
    <div class="login-card">
      <div class="login-brand">
        <span class="login-monogram">DB</span>
        <h1><?= e($shopName) ?></h1>
        <p>Content Management Portal</p>
      </div>

      <?php if ($error): ?>
        <div class="alert alert-error" role="alert"><?= e($error) ?></div>
      <?php endif; ?>

      <form method="post" action="index.php" autocomplete="off" class="login-form">
        <label class="field">
          <span>Username</span>
          <input type="text" name="username" required autofocus autocomplete="username" placeholder="admin">
        </label>
        <label class="field">
          <span>Password</span>
          <input type="password" name="password" required autocomplete="current-password" placeholder="••••••••">
        </label>
        <button type="submit" class="btn btn-primary btn-block">Sign In</button>
      </form>

      <p class="login-hint">Default credentials are in sql/seed.sql — change them after first login.</p>
      <p class="login-back"><a href="<?= e(STORE_URL) ?>">← Back to the store</a></p>

      <details class="login-diag">
        <summary>Having trouble logging in? Show diagnostics</summary>
        <p class="hint" style="margin-top:8px;">If you are viewing this CMS inside an embedded preview pane, cookies may be
        blocked there. Use the browser's <strong>"open in new tab"</strong> action on this page (or copy the URL into a
        normal browser tab) and log in from there — it will work.</p>
        <p class="mono" style="margin-top:8px;font-size:11px;color:var(--muted);" data-diag><?= e($diagJson) ?></p>
      </details>
    </div>
  </main>

  <script>
    /* Storage Access API: if the CMS is embedded in a cross-site iframe and the
       browser blocks the session cookie, ask the user (via the browser prompt)
       for storage access on the first click of "Sign In". Harmless everywhere
       else — if unsupported, denied OR the prompt hangs, the form submits
       normally after at most 2 seconds (never blocks the login). */
    (function () {
      try {
        if (window.top === window.self) return;              // not in an iframe
        if (!document.hasStorageAccess) return;              // unsupported
        document.hasStorageAccess().then(function (has) {
          if (has) return;
          var form = document.querySelector(".login-form");
          if (!form) return;
          var btn = form.querySelector("button[type=submit]");
          if (!btn) return;
          var busy = false;
          btn.addEventListener("click", function (ev) {
            if (busy) return;
            if (!document.requestStorageAccess) return;      // let the form submit
            busy = true;
            ev.preventDefault();
            var done = false;
            var submit = function () {
              if (done) return;
              done = true;
              try { form.submit(); } catch (e) { window.location.reload(); }
            };
            // Hard cap: even if the permission prompt hangs, submit anyway.
            var cap = setTimeout(submit, 2000);
            document.requestStorageAccess()
              .then(function () { clearTimeout(cap); submit(); })  // cookies now allowed
              .catch(function () { clearTimeout(cap); submit(); }); // denied -> normal flow
          });
        }).catch(function () { /* ignore */ });
      } catch (e) { /* ignore */ }
    })();
  </script>
</body>
</html>
