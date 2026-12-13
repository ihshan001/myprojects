<?php /** @var array $entries */ ?>
<div class="a-card">
  <h2>Recent activity</h2>
  <table class="a-table">
    <thead><tr><th>When (UTC)</th><th>Who</th><th>Action</th><th>Record</th><th>Detail</th></tr></thead>
    <tbody>
      <?php foreach ($entries as $entry): ?>
      <tr>
        <td><?= e($entry['created_at']) ?></td>
        <td><?= e($entry['email'] ?? '—') ?></td>
        <td><code style="font-size:12px"><?= e($entry['action']) ?></code></td>
        <td><?= e($entry['entity']) ?><?= $entry['entity_id'] ? ' #' . (int)$entry['entity_id'] : '' ?></td>
        <td><?= e($entry['detail']) ?></td>
      </tr>
      <?php endforeach ?>
      <?php if (!$entries): ?>
      <tr><td colspan="5" class="a-note">Nothing logged yet.</td></tr>
      <?php endif ?>
    </tbody>
  </table>
</div>
