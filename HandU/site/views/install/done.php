<?php
/**
 * The installer's last screen.
 *
 * @var bool   $seeded
 * @var string $adminUrl
 * @var string $siteUrl
 */
?>
<div class="screen">
  <div class="screen-scroll inset-screen success">
    <div class="celebrate"><?= tile('Check', 3, 54) ?></div>
    <h1>Installed</h1>
    <p>
      The database is ready<?= $seeded ? ' and the sample catalogue is loaded' : '' ?>.
      The installer has locked itself.
    </p>
    <div class="grid gap-3 mt-8">
      <?= button('Open the admin', ['href' => $adminUrl, 'after' => 'ArrowRight']) ?>
      <?= button('View the site', ['variant' => 3, 'href' => $siteUrl]) ?>
    </div>
    <p class="caption mt-5">
      Delete the <code>install/</code> folder for extra safety, and check
      <a href="<?= e(url('health')) ?>">/health</a> to confirm everything is green.
    </p>
  </div>
</div>
