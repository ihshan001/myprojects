<?php
/** @var string $name Form field name, normally icon. @var string $value Current icon key. @var string $id Unique select id. */
$name = (string)($name ?? 'icon');
$value = (string)($value ?? '');
$id = (string)($id ?? 'icon-choice');
$iconNames = App\Support\Icons::names();
sort($iconNames, SORT_NATURAL | SORT_FLAG_CASE);
$iconLabel = static fn(string $key): string => trim((string)preg_replace('/([a-z0-9])([A-Z])/', '$1 $2', $key));
$known = in_array($value, $iconNames, true);
?>
<div class="a-icon-picker a-field" data-icon-picker>
  <label class="a-label" data-icon-select-label for="<?= e($id) ?>">Symbol</label>
  <div class="a-icon-preview">
    <span class="a-icon-glyph" data-icon-glyph><?= icon($known ? $value : 'CircleHelp', 20) ?></span>
    <span>
      <b data-icon-label><?= e($known ? $iconLabel($value) : 'Choose a symbol') ?></b>
      <small>Preview — this picture appears on the website</small>
    </span>
  </div>
  <div class="a-icon-tools">
    <select class="a-select" id="<?= e($id) ?>" name="<?= e($name) ?>" data-icon-select>
      <?php if (!$known && $value !== ''): ?>
      <option value="<?= e($value) ?>" selected>Current symbol — choose a replacement</option>
      <?php endif ?>
      <?php foreach ($iconNames as $iconName): ?>
      <option value="<?= e($iconName) ?>" <?= $value === $iconName ? 'selected' : '' ?>><?= e($iconLabel($iconName)) ?></option>
      <?php endforeach ?>
    </select>
    <button class="a-btn ghost small a-icon-browse" type="button" data-icon-browse aria-haspopup="dialog">
      Browse picture choices
    </button>
  </div>
  <p class="a-note">Choose by the picture and plain-language name. No icon code to remember.</p>
</div>
