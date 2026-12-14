<?php /** @var array $entries */ ?>
<div class="a-card">
  <h2>Recent activity</h2>
  <table class="a-table">
    <thead><tr><th>When (UTC)</th><th>Who</th><th>Action</th><th>Record</th><th>Detail</th></tr></thead>
    <tbody>
      <?php foreach ($entries as $entry): ?>
      <tr>
        <td data-label="When"><?= e(date('j M Y, H:i', strtotime($entry['created_at'] . ' UTC'))) ?></td>
        <td data-label="Who"><?= e($entry['email'] ?? '—') ?></td>
        <td data-label="Action"><code style="font-size:12px"><?= e($entry['action']) ?></code></td>
        <td data-label="Record"><?= e($entry['entity']) ?><?= $entry['entity_id'] ? ' #' . (int)$entry['entity_id'] : '' ?></td>
        <td data-label="Detail"><?= e($entry['detail']) ?></td>
      </tr>
      <?php endforeach ?>
      <?php if (!$entries): ?>
      <tr><td colspan="5" class="a-note">Nothing logged yet.</td></tr>
      <?php endif ?>
    </tbody>
  </table>
</div>
