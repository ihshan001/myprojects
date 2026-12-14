<section class="splash">
  <?php
    // The office chooses this picture. The alt text comes from the photo's own
    // record, so replacing the image cannot leave a stale description behind.
    $splashPhoto = App\Support\Media::find(setting('splash_photo', 'splash-night'));
  ?>
  <?php if ($splashPhoto): ?>
  <img class="splash-image" src="<?= e(url($splashPhoto['file_path'])) ?>" alt="<?= e($splashPhoto['alt']) ?>" fetchpriority="high">
  <?php endif ?>
  <div class="splash-glow" aria-hidden="true"></div>
  <?= logo('night') ?>
  <div class="splash-copy">
    <h1><?= e(setting('title_1')) ?><span><?= e(setting('title_2')) ?></span></h1>
    <p><?= e(setting('sub_1')) ?><br><?= e(setting('sub_2')) ?></p>
  </div>
  <div class="splash-open">
    <?= button('Explore Packages', ['block' => true, 'size' => 'lg', 'after' => 'ArrowRight', 'href' => url('home')]) ?>
  </div>
  <?= ornament() ?>
</section>
