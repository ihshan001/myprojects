<section class="splash">
  <img class="splash-image" src="<?= e(App\Support\Media::url('splash-night')) ?>" alt="Pilgrims at the Kaaba in Makkah at twilight" fetchpriority="high">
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
