<?php
/**
 * Shown when the installer is opened after it has already run.
 */
?>
<div class="screen">
  <div class="screen-scroll inset-screen success">
    <div class="celebrate"><?= tile('ShieldCheck', 1, 54) ?></div>
    <h1>Already installed</h1>
    <p>This site is set up. To start again, delete <code>storage/installed.lock</code> on the server.</p>
    <div class="grid gap-3 mt-8">
      <?= button('Go to the admin', ['href' => url('admin/login'), 'after' => 'ArrowRight']) ?>
      <?= button('View the site', ['variant' => 3, 'href' => url('home')]) ?>
    </div>
  </div>
</div>
