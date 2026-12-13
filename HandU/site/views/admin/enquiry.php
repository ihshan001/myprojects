<?php /** @var array $enquiry @var array $party @var array|null $date */ ?>
<div class="a-card">
  <h2><?= e($enquiry['reference']) ?> · <span class="a-pill <?= e($enquiry['status']) ?>"><?= e($enquiry['status']) ?></span></h2>
  <table class="a-table">
    <tbody>
      <tr><th style="width:180px">Name</th><td><?= e($enquiry['name']) ?></td></tr>
      <tr><th>Phone</th><td><a href="tel:<?= e($enquiry['phone']) ?>"><?= e($enquiry['phone']) ?></a>
        <a class="a-btn ghost small" style="margin-left:8px" target="_blank" rel="noreferrer"
           href="https://wa.me/<?= e(preg_replace('/\D/', '', $enquiry['phone'])) ?>">WhatsApp</a></td></tr>
      <tr><th>Email</th><td><a href="mailto:<?= e($enquiry['email']) ?>"><?= e($enquiry['email']) ?></a></td></tr>
      <tr><th>Type</th><td><?= e($enquiry['kind']) ?></td></tr>
      <?php if ($enquiry['package_name']): ?>
      <tr><th>Package</th><td><?= e($enquiry['package_name']) ?></td></tr>
      <tr><th>Departure</th><td><?= e($enquiry['depart_date']) ?>
        <?php if ($date): ?><br><small style="color:#6b7280"><?= (int)$date['seats_left'] ?> seats left, <?= (int)$date['seats_held'] ?> held</small><?php endif ?></td></tr>
      <?php endif ?>
      <?php if ($party): ?>
      <tr><th>Travellers</th><td><?= e(implode(' · ', array_map(fn($k, $v) => $v . ' ' . $k, array_keys($party), $party))) ?></td></tr>
      <?php endif ?>
      <?php if ($enquiry['tier']): ?>
      <tr><th>Service</th><td><?= e($enquiry['tier']) ?> · <?= e($enquiry['room']) ?> · <?= e($enquiry['payment']) ?></td></tr>
      <?php endif ?>
      <?php if ($enquiry['total_lkr']): ?>
      <tr><th>Total</th><td><b><?= e(App\Support\Money::format((int)$enquiry['total_lkr'])) ?></b>
        <small style="color:#6b7280"> at <?= e((string)(float)$enquiry['rate_used']) ?> LKR/SAR on the day of the request</small></td></tr>
      <?php endif ?>
      <?php if ($enquiry['extras_json'] && $enquiry['extras_json'] !== '[]'): ?>
      <tr><th>Trip details</th><td><code style="font-size:12px"><?= e($enquiry['extras_json']) ?></code></td></tr>
      <?php endif ?>
      <tr><th>Their message</th><td><?= $enquiry['notes'] !== '' ? paragraph($enquiry['notes']) : '—' ?></td></tr>
      <tr><th>Received</th><td><?= e($enquiry['created_at']) ?> UTC</td></tr>
    </tbody>
  </table>
</div>

<div class="a-card">
  <h2>Update status</h2>
  <form method="post" class="a-actions">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="status">
    <select class="a-select" style="width:200px" name="status">
      <?php foreach (['new' => 'New', 'contacted' => 'Contacted', 'booked' => 'Booked', 'lost' => 'Lost', 'expired' => 'Expired'] as $key => $label): ?>
      <option value="<?= $key ?>" <?= $enquiry['status'] === $key ? 'selected' : '' ?>><?= $label ?></option>
      <?php endforeach ?>
    </select>
    <button class="a-btn" type="submit">Save status</button>
  </form>
  <p class="a-note">Marking a request <b>Booked</b> keeps its seats. Moving it to <b>Lost</b> does not by itself return
    seats — use the release button below so availability stays honest.</p>
</div>

<div class="a-card">
  <h2>Internal notes</h2>
  <form method="post">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="notes">
    <textarea class="a-textarea" name="admin_notes" rows="4"><?= e($enquiry['admin_notes']) ?></textarea>
    <div class="a-actions"><button class="a-btn" type="submit">Save notes</button></div>
  </form>
</div>

<div class="a-actions">
  <form method="post"><?= csrf_field() ?>
    <input type="hidden" name="action" value="release">
    <button class="a-btn ghost" type="submit" onclick="return confirm('Return the held seats to sale?')">Release seats</button></form>
  <form method="post"><?= csrf_field() ?>
    <input type="hidden" name="action" value="delete">
    <button class="a-btn danger" type="submit" onclick="return confirm('Delete this enquiry permanently?')">Delete</button></form>
  <a class="a-btn ghost" href="<?= e(url('admin/enquiries')) ?>">← Back to inbox</a>
</div>
