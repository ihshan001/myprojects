<?php /** @var array $grouped */ ?>
<form method="post">
  <?= csrf_field() ?>
  <?php /* Groups sit side by side on a wide screen: 62 settings one card per
           row would be a long scroll for no reason. */ ?>
  <div class="a-grid2 a-settings">
  <?php foreach ($grouped as $group => $items): ?>
  <div class="a-card">
    <h2><?= e(ucfirst($group)) ?></h2>
    <?php foreach ($items as $item): ?>
    <div class="a-field">
      <label class="a-label" for="set-<?= e($item['key']) ?>"><?= e($item['label'] !== '' ? $item['label'] : $item['key']) ?></label>
      <?php if ($item['input_type'] === 'textarea'): ?>
      <textarea class="a-textarea" id="set-<?= e($item['key']) ?>" name="set_<?= e($item['key']) ?>" rows="3"><?= e($item['value']) ?></textarea>
      <?php else: ?>
      <input class="a-input" id="set-<?= e($item['key']) ?>"
             type="<?= in_array($item['input_type'], ['number', 'tel', 'email', 'url'], true) ? e($item['input_type']) : 'text' ?>"
             name="set_<?= e($item['key']) ?>" value="<?= e($item['value']) ?>">
      <?php endif ?>
      <p class="a-note"><code>set_<?= e($item['key']) ?></code></p>
    </div>
    <?php endforeach ?>
  </div>
  <?php endforeach ?>
  </div>
  <div class="a-actions"><button class="a-btn" type="submit">Save all settings</button></div>
</form>
