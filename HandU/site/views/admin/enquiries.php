<?php /** @var array $result @var array $counts @var string $status @var string $search */ ?>
<div class="a-card">
  <div class="a-head" style="margin-bottom:12px">
    <form method="get" style="display:flex;gap:8px;flex-wrap:wrap">
      <input class="a-input" style="width:220px" name="q" value="<?= e($search) ?>" placeholder="Name, phone, reference…">
      <select class="a-select" style="width:150px" name="status">
        <option value="">All statuses</option>
        <?php foreach (['new', 'contacted', 'booked', 'lost', 'expired'] as $option): ?>
        <option value="<?= $option ?>" <?= $status === $option ? 'selected' : '' ?>>
          <?= ucfirst($option) ?> (<?= (int)($counts[$option] ?? 0) ?>)</option>
        <?php endforeach ?>
      </select>
      <button class="a-btn" type="submit">Filter</button>
      <?php if ($status !== '' || $search !== ''): ?>
      <a class="a-btn ghost" href="<?= e(url('admin/enquiries')) ?>">Clear</a>
      <?php endif ?>
    </form>
    <form method="post"><?= csrf_field() ?>
      <input type="hidden" name="action" value="export">
      <button class="a-btn ghost" type="submit">Export CSV</button></form>
  </div>

  <table class="a-table">
    <thead><tr><th>Reference</th><th>Name</th><th>Contact</th><th>Type</th><th>Package</th><th>Total</th><th>Status</th><th>Received</th></tr></thead>
    <tbody>
      <?php foreach ($result['items'] as $item): ?>
      <tr>
        <td><a href="<?= e(url('admin/enquiry/' . $item['id'])) ?>"><?= e($item['reference']) ?></a></td>
        <td><?= e($item['name']) ?></td>
        <td><?= e($item['phone']) ?><br><small style="color:#6b7280"><?= e($item['email']) ?></small></td>
        <td><?= e($item['kind']) ?></td>
        <td><?= e($item['package_name'] ?? '—') ?><?= $item['depart_date'] ? '<br><small style="color:#6b7280">' . e($item['depart_date']) . '</small>' : '' ?></td>
        <td><?= $item['total_lkr'] ? e(App\Support\Money::format((int)$item['total_lkr'])) : '—' ?></td>
        <td><span class="a-pill <?= e($item['status']) ?>"><?= e($item['status']) ?></span></td>
        <td><?= e(date('j M, H:i', strtotime($item['created_at'] . ' UTC'))) ?></td>
      </tr>
      <?php endforeach ?>
      <?php if (!$result['items']): ?>
      <tr><td colspan="8" class="a-note">No enquiries match.</td></tr>
      <?php endif ?>
    </tbody>
  </table>

  <?php if ($result['pages'] > 1): ?>
  <div class="a-actions">
    <?php for ($p = 1; $p <= $result['pages']; $p++): ?>
    <a class="a-btn <?= $p === $result['page'] ? '' : 'ghost' ?> small"
       href="<?= e(url('admin/enquiries?page=' . $p . ($status !== '' ? '&status=' . urlencode($status) : '') . ($search !== '' ? '&q=' . urlencode($search) : ''))) ?>"><?= $p ?></a>
    <?php endfor ?>
  </div>
  <?php endif ?>
</div>
