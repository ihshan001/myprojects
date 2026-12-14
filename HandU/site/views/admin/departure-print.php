<?php
/**
 * One departure, on paper.
 *
 * The office hands this to the guide at the airport: who is travelling, how to
 * reach them, and which booking each person belongs to. It is the sheet that
 * was being written out by hand from the screen, so it prints properly — no
 * navigation, no buttons, one row per traveller — and it is reachable from the
 * departures list with one link.
 *
 * @var array $package
 * @var array $date
 * @var array $rows   enquiries on this date
 * @var int   $travellers
 */
$company = setting('company_name', 'Nur Al-Haram');
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Departure <?= e(date('j M Y', strtotime($date['depart_date']))) ?> — <?= e($package['name']) ?></title>
<style>
  * { box-sizing: border-box; }
  body { font: 13px/1.45 -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #1c1917;
         margin: 28px; max-width: 900px; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  .sub { color: #57534e; margin: 0 0 18px; }
  .facts { display: flex; flex-wrap: wrap; gap: 22px; margin: 0 0 22px; padding: 12px 16px;
           border: 1px solid #d6d3d1; border-radius: 8px; background: #faf9f7; }
  .facts b { display: block; font-size: 15px; }
  .facts span { color: #57534e; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 7px 9px; border-bottom: 1px solid #e7e5e4; vertical-align: top; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #57534e;
       border-bottom: 2px solid #1c1917; }
  td.num { text-align: right; white-space: nowrap; }
  .booked { font-weight: 600; }
  .pending { color: #b45309; }
  .sign { margin-top: 26px; display: flex; gap: 40px; }
  .sign div { flex: 1; border-top: 1px solid #1c1917; padding-top: 6px; font-size: 11px; color: #57534e; }
  .tools { margin-bottom: 18px; }
  .tools a, .tools button { font: inherit; padding: 7px 14px; border-radius: 8px; border: 1px solid #1c1917;
                            background: #1c1917; color: #fff; text-decoration: none; cursor: pointer; }
  .tools a { background: #fff; color: #1c1917; }
  @media print {
    body { margin: 0; max-width: none; }
    .tools { display: none; }
    th { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
</head>
<body>
<div class="tools">
  <button type="button" onclick="window.print()">Print this list</button>
  <a href="<?= e(url('admin/departures/' . (int)$package['id'])) ?>">Back to the departures</a>
</div>

<h1><?= e($company) ?> — <?= e($package['name']) ?></h1>
<p class="sub">Departure <?= e(date('l j F Y', strtotime($date['depart_date']))) ?>
  · <?= e($package['route']) ?> · <?= (int)$package['days'] ?> nights</p>

<div class="facts">
  <div><span>Travellers on this sheet</span><b><?= (int)$travellers ?></b></div>
  <div><span>Bookings</span><b><?= count($rows) ?></b></div>
  <div><span>Places still free</span><b><?= (int)$date['seats_left'] ?></b></div>
  <div><span>Print this on</span><b><?= e(date('j M Y, H:i')) ?></b></div>
</div>

<table>
  <thead><tr><th>Booking</th><th>Traveller</th><th>Phone</th><th>Party</th><th>Room</th><th>Status</th><th>Notes</th></tr></thead>
  <tbody>
    <?php foreach ($rows as $row):
        $party = json_decode((string)($row['party_json'] ?: '{}'), true) ?: [];
        $bits = [];
        foreach (['adults' => 'adult', 'children' => 'child', 'infants' => 'infant'] as $key => $word) {
            if (!empty($party[$key])) {
                $bits[] = (int)$party[$key] . ' ' . $word . ((int)$party[$key] === 1 ? '' : 's');
            }
        }
    ?>
    <tr>
      <td class="booked"><?= e($row['reference']) ?></td>
      <td><?= e($row['name']) ?></td>
      <td><?= e($row['phone']) ?></td>
      <td><?= e(implode(', ', $bits)) ?></td>
      <td><?= e($row['room']) ?></td>
      <td class="<?= $row['status'] === 'booked' ? '' : 'pending' ?>"><?= e(status_label((string)$row['status'])) ?></td>
      <td><?= e($row['notes']) ?><?= $row['admin_notes'] !== '' ? ' <i>(' . e($row['admin_notes']) . ')</i>' : '' ?></td>
    </tr>
    <?php endforeach ?>
    <?php if (!$rows): ?>
    <tr><td colspan="7">Nobody is booked on this date yet.</td></tr>
    <?php endif ?>
  </tbody>
</table>

<div class="sign">
  <div>Guide's name</div>
  <div>Signature</div>
  <div>Date</div>
</div>
</body>
</html>
