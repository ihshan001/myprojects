<?php
/**
 * What the agency sells.
 *
 * Hajj and Umrah are here as two rows, not as two words in the code. The point
 * of the screen: an agency that starts selling a Ziyarah tour types the name and
 * it appears in the trip form, the packages filter and on the website — without
 * anybody opening a file.
 *
 * @var array $types
 * @var array $user
 */
?>
<div class="a-card">
  <h2>What you sell</h2>
  <p class="a-note" style="margin-top:0">
    These are the choices on the website's filter and in the form you fill in when you add a
    journey. Add one for any trip you sell — Ziyarah, Ramadan, a family tour. Renaming one
    updates every package that uses it.
  </p>

  <?php if (!$types): ?>
  <div class="a-empty">
    <b>Nothing here yet.</b>
    <p class="a-note">Add the first one below — for most agencies that is Umrah.</p>
  </div>
  <?php endif ?>

  <ul class="a-list">
    <?php foreach ($types as $type): ?>
    <li class="a-item">
      <details class="a-journey">
        <summary>
          <div class="a-item-main">
            <div class="a-item-who">
              <b class="a-item-name"><?= e($type['name']) ?></b>
              <?php if (!(int)$type['is_published']): ?>
              <span class="a-pill draft">Hidden from the website</span>
              <?php endif ?>
            </div>
            <p class="a-item-what">
              <?php if ($type['blurb'] !== ''): ?><?= e($type['blurb']) ?><?php else: ?>
              <em>No description — the website shows just the name.</em>
              <?php endif ?>
            </p>
            <p class="a-item-meta">
              <?= (int)$type['used_by'] ?> package<?= (int)$type['used_by'] === 1 ? '' : 's' ?>
              <?php if ((int)$type['used_by'] > 0): ?>
              · <a href="<?= e(url('admin/packages?type=' . urlencode((string)$type['name']))) ?>">see them</a>
              <?php endif ?>
            </p>
          </div>
          <span class="a-btn ghost small"><?= icon('Pencil', 14) ?> Edit</span>
        </summary>

        <form method="post" class="a-journeyform">
          <?= csrf_field() ?>
          <input type="hidden" name="action" value="save">
          <input type="hidden" name="id" value="<?= (int)$type['id'] ?>">
          <div class="a-grid2">
            <label class="a-field">
              <span class="a-label">Name</span>
              <input class="a-input" name="name" value="<?= e($type['name']) ?>" maxlength="40" required>
            </label>
            <label class="a-field">
              <span class="a-label">Order on the website</span>
              <input class="a-input" name="sort_order" type="number" value="<?= (int)$type['sort_order'] ?>" min="0">
            </label>
          </div>
          <label class="a-field">
            <span class="a-label">One line under the heading <em>(optional)</em></span>
            <input class="a-input" name="blurb" value="<?= e($type['blurb']) ?>" maxlength="160"
                   placeholder="A shorter journey to Makkah and Madinah, any time of year.">
          </label>
          <label class="a-check">
            <input type="checkbox" name="is_published" value="1" <?= (int)$type['is_published'] ? 'checked' : '' ?>>
            <span>Show it on the website</span>
          </label>
          <div class="a-actions">
            <button class="a-btn" type="submit">Save</button>
          </div>
        </form>
        <?php if ((int)$type['used_by'] === 0): ?>
        <form method="post" class="a-actions" style="margin-top:0">
          <?= csrf_field() ?>
          <input type="hidden" name="action" value="delete">
          <input type="hidden" name="id" value="<?= (int)$type['id'] ?>">
          <button class="a-btn ghost small" type="submit"
                  onclick="return confirm('Remove <?= e($type['name']) ?>? Nothing uses it, so nothing breaks.')">
            Remove this journey
          </button>
        </form>
        <?php else: ?>
        <p class="a-note" style="margin:0 0 14px">
          It is used by <?= (int)$type['used_by'] ?> package<?= (int)$type['used_by'] === 1 ? '' : 's' ?>,
          so it cannot be removed until those are moved to another journey.
        </p>
        <?php endif ?>
      </details>
    </li>
    <?php endforeach ?>
  </ul>
</div>

<div class="a-card">
  <h2>Add a journey</h2>
  <form method="post">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="save">
    <div class="a-grid2">
      <label class="a-field">
        <span class="a-label">Name</span>
        <input class="a-input" name="name" placeholder="Ziyarah tour" maxlength="40" required>
      </label>
      <label class="a-field">
        <span class="a-label">Order on the website</span>
        <input class="a-input" name="sort_order" type="number" value="<?= count($types) + 1 ?>" min="0">
      </label>
    </div>
    <label class="a-field">
      <span class="a-label">One line under the heading <em>(optional)</em></span>
      <input class="a-input" name="blurb" maxlength="160" placeholder="A short visit to the historic sites.">
    </label>
    <label class="a-check">
      <input type="checkbox" name="is_published" value="1" checked>
      <span>Show it on the website</span>
    </label>
    <div class="a-actions">
      <button class="a-btn" type="submit">Add journey</button>
    </div>
  </form>
</div>
