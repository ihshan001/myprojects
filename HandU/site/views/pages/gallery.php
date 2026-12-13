<?php /** @var array $pageMeta @var string $category @var array $categories @var array $items */ ?>
<?php /* Wide screens get the desktop tree; the phone tree below is
         hidden once it is on. Both render from the same data. */ ?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/copy', get_defined_vars() + ['kind' => 'gallery']) ?>
</div>
<div class="phone-only">
<div class="screen screen-scroll">
  <header class="screen-head">
    <div class="title-row">
      <a class="icon-btn icon-btn-1" href="<?= e(url('home')) ?>" aria-label="Back"><?= icon('ArrowLeft', 21) ?></a>
      <h1><?= e($pageMeta['title'] ?? 'Gallery') ?></h1>
      <a class="icon-btn icon-btn-1" href="<?= e(url('menu')) ?>" aria-label="Menu"><?= icon('Menu', 21) ?></a>
    </div>
    <p><?= e($pageMeta['intro'] ?? '') ?></p>
  </header>
  <div class="inset-screen">
    <div class="segments segments-1" role="group" aria-label="Gallery categories" data-filter>
      <?php foreach ($categories as $option): ?>
      <a class="<?= $option === $category ? 'is-on' : '' ?>" role="button"
         aria-pressed="<?= $option === $category ? 'true' : 'false' ?>"
         href="<?= e(url('gallery?category=' . rawurlencode($option))) ?>"><?= e($option) ?></a>
      <?php endforeach ?>
    </div>
  </div>
  <div class="gallery-grid">
    <?php foreach ($items as $item): ?>
    <figure class="gallery-tile" data-reveal data-lightbox="<?= e(url($item['file_path'])) ?>" data-caption="<?= e($item['caption']) ?>">
      <?= photo($item['slug'], $item['alt'], true) ?>
      <figcaption><?= e($item['caption']) ?></figcaption>
    </figure>
    <?php endforeach ?>
  </div>
  <div class="inset-screen">
    <p class="d-note"><?= e(setting('gallery_note', 'Images illustrate our destinations and the group travel experience.')) ?></p>
  </div>
</div>
</div>
