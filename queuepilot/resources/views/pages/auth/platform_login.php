<?php
/**
 * Isolated Platform Admin sign-in.
 *
 * Intentionally separate from the public /login page: no clinic registration
 * link, no clinic demo accounts, and only accepts super_admin credentials.
 */
use App\Core\Session;

$errors = Session::takeFlash('errors') ?? [];
$old = Session::takeFlash('old') ?? [];
$val = static fn (string $k, string $d = ''): string => (string) ($old[$k] ?? $d);
?>
<!DOCTYPE html>
<html lang="en" class="h-full">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#06322E">
  <meta name="csrf-token" content="<?= e(csrf_token()) ?>">
  <meta name="robots" content="noindex, nofollow">
  <title>Platform Admin · <?= e($appName ?? \App\Core\Env::get('app.name', 'QueuePilot')) ?></title>
  <link rel="manifest" href="<?= e(url('manifest.webmanifest')) ?>">
  <link rel="icon" href="<?= e(asset('img/icon.svg')) ?>" type="image/svg+xml">
  <link rel="stylesheet" href="<?= e(asset('build/app.css')) ?>">
</head>
<body class="lp auth-page h-full">
<?php include QP_ROOT . '/resources/views/partials/icons.php'; ?>

<?php if (($flash = notice()) !== null): ?>
  <div class="fixed left-1/2 top-4 z-50 w-[min(92vw,28rem)] -translate-x-1/2 rise rounded-xl border px-4 py-3 text-sm shadow-lg
    <?= $flash['type'] === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800' ?>">
    <?= e($flash['message']) ?>
  </div>
<?php endif; ?>

<main class="min-h-full flex items-center justify-center p-6">
  <div class="auth-card w-full max-w-md">
    <p class="auth-kicker">Restricted console</p>
    <h1 class="lp-display auth-title">Platform Owner Sign in</h1>
    <p class="auth-sub">Access is restricted to platform administrators.</p>

    <?php if ($errors !== []): ?>
      <div class="auth-errors" role="alert">
        <ul class="list-inside list-disc space-y-0.5">
          <?php foreach ($errors as $msg): ?><li><?= e($msg) ?></li><?php endforeach; ?>
        </ul>
      </div>
    <?php endif; ?>

    <form method="post" action="<?= e(url('platform-admin/login')) ?>" class="auth-form" novalidate>
      <?= csrf_field() ?>
      <div>
        <label class="label" for="email">Email address</label>
        <input class="input" id="email" name="email" type="email" autocomplete="username"
               required value="<?= e($val('email', $email ?? '')) ?>" placeholder="owner@platform.example">
      </div>
      <div>
        <label class="label" for="password">Password</label>
        <input class="input" id="password" name="password" type="password" autocomplete="current-password"
               required placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;">
      </div>
      <button class="lp-btn w-full" type="submit">Sign in to Platform Admin</button>
    </form>
  </div>
</main>

<script src="<?= e(asset('js/app.js')) ?>" defer></script>
</body>
</html>
