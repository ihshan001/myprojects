<?php
/**
 * About — the phone layout, mirroring src/pages/info.js aboutPage().
 *
 * The prose, the figures and the photograph are settings rows, so the office can
 * rewrite this page from Settings → About without a deploy.
 *
 * @var array $pageMeta
 */
?>
<?php /* Wide screens get the desktop tree; the phone tree below is
         hidden once it is on. Both render from the same data. */ ?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/copy', get_defined_vars() + ['kind' => 'about']) ?>
</div>
<div class="phone-only">
<div class="screen">
  <header class="screen-head">
    <div class="title-row">
      <?= iconButton('ChevronLeft', 'Back', ['href' => url('home'), 'size' => 26]) ?>
      <h1><?= e($pageMeta['title']) ?></h1>
    </div>
    <p><?= e($pageMeta['intro']) ?></p>
  </header>

  <article class="screen-scroll inset-screen about">
    <div class="cover">
      <?= photo(setting('about_photo', 'makkah-day'), setting('about_photo_alt', '')) ?>
    </div>
    <div class="about-copy">
      <p>At <?= e(setting('company_name')) ?>, <?= e(setting('about_lede')) ?></p>
      <p><?= e(setting('about_body_1')) ?></p>
      <p><?= e(setting('about_body_2')) ?></p>
      <?= button('Why Choose Us', ['href' => url('why-us'), 'variant' => 6, 'after' => 'ChevronRight']) ?>
    </div>
  </article>
</div>
</div>
