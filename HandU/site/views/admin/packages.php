<?php /** @var array $packages */ ?>
<div class="a-card">
  <div class="a-head" style="margin-bottom:14px">
    <h2 style="margin:0">All packages</h2>
    <a class="a-btn" href="<?= e(url('admin/package/0')) ?>">+ New package</a>
  </div>
  <table class="a-table">
    <thead><tr><th>Name</th><th>Type</th><th>Price</th><th>Days</th><th>Stars</th><th>Departures</th><th>Live</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($packages as $package): ?>
      <?php $open = (int)scalar('SELECT COUNT(*) FROM package_dates WHERE package_id = ? AND is_open = 1 AND seats_left > 0 AND depart_date >= ?', [$package['id'], gmdate('Y-m-d')], 0) ?>
      <tr>
        <td data-label="Name"><a href="<?= e(url('admin/package/' . $package['id'])) ?>"><b><?= e($package['name']) ?></b></a>
            <br><code style="font-size:11px;color:#6b7280"><?= e($package['slug']) ?></code></td>
        <td data-label="Type"><?= e($package['trip_type']) ?></td>
        <td data-label="Price"><?= e(App\Support\Money::sarAsLkr((int)$package['price_sar'])) ?><br>
            <small style="color:#6b7280"><?= e(App\Support\Money::sar((int)$package['price_sar'])) ?></small></td>
        <td data-label="Days"><?= (int)$package['days'] ?></td>
        <td data-label="Stars"><?= (int)$package['stars'] ?>★</td>
        <td data-label="Departures"><a href="<?= e(url('admin/departures/' . $package['id'])) ?>"><?= $open ?> open</a></td>
        <td data-label="Live"><?= (int)$package['is_published'] === 1 ? '✓' : '—' ?></td>
        <td data-label="" style="white-space:nowrap">
          <form method="post" class="a-inline"><?= csrf_field() ?>
            <input type="hidden" name="action" value="toggle"><input type="hidden" name="id" value="<?= (int)$package['id'] ?>">
            <button class="a-btn ghost small" type="submit"><?= (int)$package['is_published'] === 1 ? 'Hide' : 'Show' ?></button></form>
          <form method="post" class="a-inline"><?= csrf_field() ?>
            <input type="hidden" name="action" value="duplicate"><input type="hidden" name="id" value="<?= (int)$package['id'] ?>">
            <button class="a-btn ghost small" type="submit">Copy</button></form>
          <form method="post" class="a-inline"
                onsubmit="return confirm('Delete <?= e(addslashes($package['name'])) ?>? Its dates and prices go with it. This cannot be undone.');">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?= (int)$package['id'] ?>">
            <button class="a-btn ghost small" type="submit">Delete</button></form>
        </td>
      </tr>
      <?php endforeach ?>
    </tbody>
  </table>
</div>
