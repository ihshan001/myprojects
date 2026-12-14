<?php
$dialogIconNames = App\Support\Icons::names();
sort($dialogIconNames, SORT_NATURAL | SORT_FLAG_CASE);
$dialogIconLabel = static fn(string $key): string => trim((string)preg_replace('/([a-z0-9])([A-Z])/', '$1 $2', $key));
?>
<dialog class="a-icon-dialog" id="a-icon-dialog" aria-labelledby="a-icon-title">
  <div class="a-icon-dialog-head">
    <div>
      <h2 id="a-icon-title">Choose a picture</h2>
      <p>Pick the symbol that fits. Search by an everyday word, then see it before saving.</p>
    </div>
    <button class="a-btn ghost small" type="button" data-icon-close>Close</button>
  </div>
  <label class="a-sr" for="a-icon-search">Search picture choices</label>
  <input class="a-input a-icon-search" id="a-icon-search" type="search" data-icon-search placeholder="Try plane, shield, heart…">
  <div class="a-icon-catalog" aria-label="Available picture choices">
    <?php foreach ($dialogIconNames as $dialogIconName): $dialogLabel = $dialogIconLabel($dialogIconName); ?>
    <button class="a-icon-choice" type="button" data-icon-choice
            data-icon-name="<?= e($dialogIconName) ?>" data-icon-label="<?= e($dialogLabel) ?>"
            aria-label="<?= e($dialogLabel) ?>" aria-pressed="false">
      <?= icon($dialogIconName, 22) ?>
      <span><?= e($dialogLabel) ?></span>
    </button>
    <?php endforeach ?>
  </div>
  <p class="a-icon-empty" data-icon-empty hidden>No picture matches that search. Try another word.</p>
</dialog>
