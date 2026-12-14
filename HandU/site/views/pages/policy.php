<?php /** @var array $policy */ ?>
<?php /* Wide screens get the desktop tree; the phone tree below is
         hidden once it is on. Both render from the same data. */ ?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/copy', get_defined_vars() + ['kind' => 'policy']) ?>
</div>
<div class="phone-only">
<div class="screen screen-scroll">
  <header class="screen-head">
    <div class="title-row">
      <a class="icon-btn icon-btn-1" href="<?= e(url('home')) ?>" aria-label="Back"><?= icon('ArrowLeft', 21) ?></a>
      <h1><?= e($policy['title']) ?></h1>
      <a class="icon-btn icon-btn-1" href="<?= e(url('menu')) ?>" aria-label="Menu"><?= icon('Menu', 21) ?></a>
    </div>
    <?php if ($policy['intro'] !== ''): ?><p><?= e($policy['intro']) ?></p><?php endif ?>
  </header>
  <div class="inset-screen">
    <?php foreach ($policy['items'] as $i => $section): ?>
    <section class="policy-block" data-reveal>
      <h2><?= $i + 1 ?>. <?= e($section['title']) ?></h2>
      <p><?= paragraph($section['body']) ?></p>
    </section>
    <?php endforeach ?>
    <p class="d-note">Questions about these terms? <a href="<?= e(url('contact')) ?>">Contact our team</a>.</p>
  </div>
</div>
</div>
