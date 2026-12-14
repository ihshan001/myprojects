<?php
/**
 * The /health screen.
 *
 * For the person who just uploaded the site: what is installed, what is
 * missing, and whether the database is reachable. It is deliberately plain —
 * it may be the only page that renders when something else cannot.
 *
 * @var array $checks  each ['ok' => bool, 'label' => string, 'value' => string, 'note' => string]
 * @var bool  $ok      whether everything that matters passed
 */
?>
<div class="screen">
  <div class="screen-scroll inset-screen success">
    <div class="celebrate"><?= tile($ok ? 'Check' : 'CircleAlert', $ok ? 3 : 2, 54) ?></div>

    <h1><?= $ok ? 'System looks healthy' : 'Something needs attention' ?></h1>
    <p>
      PHP <?= e(PHP_VERSION) ?> ·
      <?= e($ok ? 'ready to take bookings' : 'fix the items marked below') ?>
    </p>

    <div class="data-rows mt-5">
      <?php foreach ($checks as $check): ?>
      <div>
        <dt>
          <?= icon($check['ok'] ? 'CircleCheck' : 'CircleAlert', 16) ?>
          <?= e($check['label']) ?>
        </dt>
        <dd>
          <?= e($check['value']) ?><?= $check['note'] !== '' ? ' — ' . e($check['note']) : '' ?>
        </dd>
      </div>
      <?php endforeach ?>
    </div>

    <div class="grid gap-3 mt-8">
      <?= button('Go to Home', ['href' => url('home')]) ?>
      <?= button('Admin', ['variant' => 3, 'href' => url('admin')]) ?>
    </div>
  </div>
</div>
