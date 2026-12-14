<?php
/**
 * Why choose us — the phone layout, mirroring src/pages/info.js whyPage().
 *
 * @var array $pageMeta
 * @var array $benefits
 */
?>
<?php /* Wide screens get the desktop tree; the phone tree below is
         hidden once it is on. Both render from the same data. */ ?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/copy', get_defined_vars() + ['kind' => 'why']) ?>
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

  <div class="screen-scroll inset-screen">
    <h2 class="sr-only">What makes our journeys different</h2>
    <div class="benefits">
      <?php foreach ($benefits as $benefit): ?>
      <article class="benefit-card">
        <span class="medallion"><?= icon($benefit['icon'], 26) ?></span>
        <div>
          <h2><?= e($benefit['title']) ?></h2>
          <p><?= e($benefit['body']) ?></p>
        </div>
      </article>
      <?php endforeach ?>
    </div>
  </div>
</div>
</div>
