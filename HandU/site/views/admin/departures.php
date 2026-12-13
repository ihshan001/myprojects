<?php /** @var array $package @var array $dates */ ?>
<div class="a-card">
  <h2><?= e($package['name']) ?> — departures</h2>
  <table class="a-table">
    <thead><tr><th>Date</th><th>Seats left</th><th>Held</th><th>Group</th><th>Price override</th><th>Open</th><th></th></tr></thead>
    <tbody>
      <?php foreach ($dates as $date): ?>
      <tr>
        <td><b><?= e(date('D j M Y', strtotime($date['depart_date']))) ?></b></td>
        <td><?= (int)$date['seats_left'] ?> / <?= (int)$date['seats_total'] ?></td>
        <td><?= (int)$date['seats_held'] ?></td>
        <td><?= (int)$date['group_size'] ?></td>
        <td>
          <form method="post" style="display:flex;gap:6px">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="price">
            <input type="hidden" name="date_id" value="<?= (int)$date['id'] ?>">
            <input class="a-input" style="width:110px" type="number" name="price_override_sar" min="0"
                   value="<?= (int)($date['price_override_sar'] ?? 0) ?>" title="0 = use the package price">
            <button class="a-btn ghost small" type="submit">Set</button>
          </form>
        </td>
        <td><?= (int)$date['is_open'] === 1 ? '✓' : 'closed' ?></td>
        <td style="white-space:nowrap">
          <form method="post" class="a-inline"><?= csrf_field() ?>
            <input type="hidden" name="action" value="close"><input type="hidden" name="date_id" value="<?= (int)$date['id'] ?>">
            <button class="a-btn ghost small" type="submit"><?= (int)$date['is_open'] === 1 ? 'Close' : 'Open' ?></button></form>
          <form method="post" class="a-inline" style="display:inline-flex;gap:4px">
            <?= csrf_field() ?>
            <input type="hidden" name="action" value="offline"><input type="hidden" name="date_id" value="<?= (int)$date['id'] ?>">
            <input class="a-input" style="width:64px" type="number" name="seats" value="1" min="1">
            <button class="a-btn ghost small" type="submit" title="Seats sold by phone">Sold offline</button></form>
          <form method="post" class="a-inline"><?= csrf_field() ?>
            <input type="hidden" name="action" value="delete"><input type="hidden" name="date_id" value="<?= (int)$date['id'] ?>">
            <button class="a-btn danger small" type="submit" onclick="return confirm('Remove this departure?')">Delete</button></form>
        </td>
      </tr>
      <?php endforeach ?>
      <?php if (!$dates): ?>
      <tr><td colspan="7" class="a-note">No departures yet. Add the first one below.</td></tr>
      <?php endif ?>
    </tbody>
  </table>
</div>

<div class="a-card">
  <h2>Add a departure</h2>
  <form method="post" class="a-grid2">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="add">
    <div class="a-field"><label class="a-label" for="d-date">Date</label>
      <input class="a-input" id="d-date" type="date" name="depart_date" required min="<?= gmdate('Y-m-d') ?>"></div>
    <div class="a-field"><label class="a-label" for="d-seats">Seats for sale</label>
      <input class="a-input" id="d-seats" type="number" name="seats_total" value="24" min="1"></div>
    <div class="a-field"><label class="a-label" for="d-group">Group size (travelling)</label>
      <input class="a-input" id="d-group" type="number" name="group_size" value="<?= (int)$package['group_size'] ?>" min="1"></div>
    <div class="a-field" style="display:flex;align-items:flex-end">
      <button class="a-btn" type="submit">Add departure</button></div>
  </form>
</div>

<div class="a-actions"><a class="a-btn ghost" href="<?= e(url('admin/package/' . (int)$package['id'])) ?>">← Back to the package</a></div>
