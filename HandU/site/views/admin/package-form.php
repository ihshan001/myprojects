<?php /** @var array $package @var bool $isNew @var array $errors @var array $media @var array $includes @var array $hotels @var array $dates */ ?>
<?php if ($errors): ?>
<div class="a-flash is-error"><?= e(implode(' ', $errors)) ?></div>
<?php endif ?>

<form method="post" action="<?= e(url('admin/package/' . (int)$package['id'])) ?>">
  <?= csrf_field() ?>
  <div class="a-card">
    <h2>The essentials</h2>
    <div class="a-field">
      <label class="a-label" for="f-name">Package name</label>
      <input class="a-input" id="f-name" name="name" required value="<?= e($package['name']) ?>">
    </div>
    <div class="a-grid2">
      <div class="a-field">
        <label class="a-label" for="f-type">Journey type</label>
        <select class="a-select" id="f-type" name="trip_type">
          <option value="Umrah" <?= $package['trip_type'] === 'Umrah' ? 'selected' : '' ?>>Umrah</option>
          <option value="Hajj" <?= $package['trip_type'] === 'Hajj' ? 'selected' : '' ?>>Hajj</option>
        </select>
      </div>
      <div class="a-field">
        <label class="a-label" for="f-slug">URL slug</label>
        <input class="a-input" id="f-slug" name="slug" value="<?= e($package['slug']) ?>" placeholder="classic-umrah">
        <p class="a-note">Leave empty to build it from the name.</p>
      </div>
      <div class="a-field">
        <label class="a-label" for="f-price">Price per traveller (SAR)</label>
        <input class="a-input" id="f-price" name="price_sar" type="number" min="1" required value="<?= (int)$package['price_sar'] ?>">
        <p class="a-note">Shown as <?= e(App\Support\Money::sarAsLkr((int)$package['price_sar'])) ?> at the current rate.</p>
      </div>
      <div class="a-field">
        <label class="a-label" for="f-days">Days</label>
        <input class="a-input" id="f-days" name="days" type="number" min="1" required value="<?= (int)$package['days'] ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="f-stars">Hotel stars</label>
        <input class="a-input" id="f-stars" name="stars" type="number" min="1" max="5" value="<?= (int)$package['stars'] ?>">
      </div>
      <div class="a-field">
        <label class="a-label" for="f-group">Group size</label>
        <input class="a-input" id="f-group" name="group_size" type="number" min="1" value="<?= (int)$package['group_size'] ?>">
      </div>
    </div>
    <div class="a-field">
      <label class="a-label" for="f-route">Route</label>
      <input class="a-input" id="f-route" name="route" value="<?= e($package['route']) ?>">
    </div>
    <div class="a-field">
      <label class="a-label" for="f-desc">Description</label>
      <textarea class="a-textarea" id="f-desc" name="description" rows="4"><?= e($package['description']) ?></textarea>
    </div>
  </div>

  <div class="a-card">
    <h2>Photo and featuring</h2>
    <div class="a-grid2">
      <div class="a-field">
        <label class="a-label" for="f-cover">Cover photo</label>
        <select class="a-select" id="f-cover" name="cover_image">
          <option value="">— none —</option>
          <?php foreach ($media as $item): ?>
          <option value="<?= e($item['slug']) ?>" <?= $package['cover_image'] === $item['slug'] ? 'selected' : '' ?>>
            <?= e($item['slug']) ?><?= $item['category'] !== '' ? ' · ' . e($item['category']) : '' ?></option>
          <?php endforeach ?>
        </select>
        <p class="a-note">Upload more in <a href="<?= e(url('admin/media')) ?>">Photos</a>.</p>
      </div>
      <div class="a-field">
        <label class="a-label" for="f-label">Featured label</label>
        <input class="a-input" id="f-label" name="featured_label" value="<?= e($package['featured_label']) ?>" placeholder="Most Popular">
      </div>
      <div class="a-field">
        <label class="a-label" for="f-sort">Sort order</label>
        <input class="a-input" id="f-sort" name="sort_order" type="number" value="<?= (int)$package['sort_order'] ?>">
      </div>
    </div>
    <label class="a-label"><input type="checkbox" name="is_published" value="1" <?= (int)$package['is_published'] === 1 ? 'checked' : '' ?>> Published (visible on the site)</label>
    <br><label class="a-label"><input type="checkbox" name="is_featured" value="1" <?= (int)$package['is_featured'] === 1 ? 'checked' : '' ?>> Feature on the home screen</label>
  </div>

  <div class="a-card">
    <h2>What's included</h2>
    <div class="a-field">
      <label class="a-label" for="f-inc">One per line, as <code>Icon|Label</code></label>
      <textarea class="a-textarea" id="f-inc" name="includes" rows="5"><?php
        foreach ($includes as $include) { echo e($include['icon'] . '|' . $include['label']) . "\n"; }
      ?></textarea>
      <p class="a-note">Icons come from the site's set: Plane, BusFront, Hotel, FileCheck2, Users, ShieldCheck, Star, Wallet.</p>
    </div>
  </div>

  <div class="a-actions">
    <button class="a-btn" type="submit">Save package</button>
    <a class="a-btn ghost" href="<?= e(url('admin/packages')) ?>">Cancel</a>
    <?php if (!$isNew): ?>
    <a class="a-btn ghost" href="<?= e(url('admin/departures/' . (int)$package['id'])) ?>">Manage departures (<?= count($dates) ?>)</a>
    <?php endif ?>
  </div>
</form>
