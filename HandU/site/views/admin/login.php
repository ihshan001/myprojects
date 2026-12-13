<?php
/**
 * Admin sign-in.
 *
 * Rendered in the public layout so it inherits the brand rather than looking
 * like a different product. Class names are the design system's own, so the
 * fields, focus rings and button match the booking form exactly.
 *
 * @var string $error
 */
?>
<div class="screen">
  <div class="screen-scroll inset-screen success">
    <div class="celebrate"><?= tile('ShieldCheck', 1, 54) ?></div>

    <h1>Sign in</h1>
    <p>Office access to <?= e(setting('company_name', 'Nur Al-Haram')) ?>.</p>

    <?php if (!empty($error)): ?>
    <div class="error-box" role="alert"><?= icon('CircleAlert', 18) ?><?= e($error) ?></div>
    <?php endif ?>

    <form method="post" action="<?= e(url('admin/login')) ?>" class="form-stack mt-8">
      <?= csrf_field() ?>
      <label class="field"><span>Email</span>
        <input class="control" type="email" name="email" required autocomplete="username" autofocus
               value="<?= e($old['email'] ?? '') ?>"></label>
      <label class="field"><span>Password</span>
        <input class="control" type="password" name="password" required autocomplete="current-password"></label>
      <?= button('Sign in', ['type' => 'submit', 'block' => true, 'size' => 'lg']) ?>
    </form>

    <p class="caption">Five attempts per ten minutes, then a short wait.</p>
  </div>
</div>
