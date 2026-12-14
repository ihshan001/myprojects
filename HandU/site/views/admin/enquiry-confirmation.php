<?php
/**
 * A booking confirmation the office can hand over.
 *
 * This is the piece of paper that ends the phone call: who is travelling, which
 * date, what it costs, what is still owed, and what happens next. It is a
 * document, not a screen — no navigation, prints on one sheet, and can be
 * saved as a PDF by the browser when the customer wants it by email.
 *
 * @var array $enquiry
 * @var array $package
 * @var array $date
 * @var array $party
 * @var string $company
 * @var array $offices
 */
$travellers = [];
foreach (['adults' => 'Adult', 'children' => 'Child', 'infants' => 'Infant'] as $key => $word) {
    $n = (int)($party[$key] ?? 0);
    if ($n > 0) {
        $travellers[] = $n . ' × ' . $word;
    }
}
$total = (int)($enquiry['total_lkr'] ?? 0);
// Read from the ledger on the booking screen, so the sheet the customer is
// handed matches what the office recorded.
$paidSoFar = (int) ($paid ?? 0);
$outstanding = max(0, $total - $paidSoFar);
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Confirmation <?= e($enquiry['reference']) ?> — <?= e($enquiry['name']) ?></title>
<style>
  * { box-sizing: border-box; }
  body { font: 13.5px/1.5 -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #1c1917;
         margin: 30px; max-width: 760px; }
  header { display: flex; align-items: flex-start; gap: 16px; border-bottom: 2px solid #10241e;
           padding-bottom: 14px; margin-bottom: 20px; }
  header img { width: 52px; height: 52px; }
  .brand { flex: 1; }
  .brand b { display: block; font-size: 17px; letter-spacing: -.01em; }
  .brand span { color: #57534e; font-size: 12px; }
  .doc { text-align: right; }
  .doc b { display: block; font-size: 15px; }
  .doc span { color: #57534e; font-size: 12px; font-variant-numeric: tabular-nums; }
  h1 { font-size: 19px; margin: 0 0 4px; }
  .lede { color: #57534e; margin: 0 0 20px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e7e5e4; vertical-align: top; }
  th { width: 34%; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #57534e;
       font-weight: 600; }
  .money td:last-child, .money th { text-align: right; }
  .money td:last-child { font-weight: 650; font-variant-numeric: tabular-nums; }
  .total td { border-top: 2px solid #1c1917; font-size: 15px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .07em; color: #57534e;
       margin: 22px 0 8px; }
  ol { margin: 0; padding-left: 18px; }
  ol li { margin-bottom: 5px; }
  .note { background: #faf9f7; border: 1px solid #e7e5e4; border-radius: 9px; padding: 12px 14px;
          font-size: 12.5px; color: #44403c; }
  .sign { margin-top: 26px; display: flex; gap: 34px; }
  .sign div { flex: 1; border-top: 1px solid #1c1917; padding-top: 6px; font-size: 11px; color: #57534e; }
  .tools { margin-bottom: 18px; display: flex; gap: 8px; }
  .tools button, .tools a { font: inherit; font-size: 13px; font-weight: 600; padding: 8px 15px;
    border-radius: 9px; border: 1px solid #10241e; text-decoration: none; cursor: pointer;
    background: #10241e; color: #fff; }
  .tools a { background: #fff; color: #10241e; }
  footer { margin-top: 22px; padding-top: 12px; border-top: 1px solid #e7e5e4;
           font-size: 11.5px; color: #78716c; }
  @media print {
    body { margin: 0; max-width: none; font-size: 12px; }
    .tools { display: none; }
    h1 { font-size: 17px; }
    a { color: inherit; text-decoration: none; }
  }
</style>
</head>
<body>
<div class="tools">
  <button type="button" onclick="window.print()">Print or save as PDF</button>
  <a href="<?= e(url('admin/enquiry/' . (int)$enquiry['id'])) ?>">Back to the booking</a>
</div>

<header>
  <img src="<?= e(url('emblem.svg')) ?>" alt="">
  <div class="brand">
    <b><?= e($company) ?></b>
    <span><?= e($offices['address'] ?? '') ?><br>
      <?= e($offices['phone'] ?? '') ?><?= ($offices['email'] ?? '') !== '' ? ' · ' . e($offices['email']) : '' ?></span>
  </div>
  <div class="doc">
    <b>Booking confirmation</b>
    <span><?= e($enquiry['reference']) ?></span>
    <span><?= e(date('j M Y', strtotime($enquiry['created_at'] . ' UTC'))) ?></span>
  </div>
</header>

<h1><?= e($enquiry['name']) ?>, your journey is confirmed.</h1>
<p class="lede">
  <b><?= e($package['name'] ?? 'Your journey') ?></b><?php if (!empty($date['depart_date'])): ?>,
  departing <?= e(date('l j F Y', strtotime($date['depart_date']))) ?><?php endif ?>.
  Please check every line below and tell us at once if anything is wrong — after this point
  names have to match the passport.
</p>

<table>
  <tr><th>Lead traveller</th><td><?= e($enquiry['name']) ?></td></tr>
  <tr><th>Telephone</th><td><?= e($enquiry['phone']) ?></td></tr>
  <?php if (($enquiry['email'] ?? '') !== ''): ?>
  <tr><th>Email</th><td><?= e($enquiry['email']) ?></td></tr>
  <?php endif ?>
  <tr><th>Travelling</th><td><?= e(implode(', ', $travellers) ?: '—') ?></td></tr>
  <tr><th>Journey</th><td><?= e($package['name'] ?? '—') ?>
    <?php if (!empty($package['days'])): ?> · <?= (int)$package['days'] ?> nights<?php endif ?>
    <?php if (!empty($package['route'])): ?><br><span style="color:#57534e"><?= e($package['route']) ?></span><?php endif ?></td></tr>
  <?php if (!empty($date['depart_date'])): ?>
  <tr><th>Departure</th><td><?= e(date('l j F Y', strtotime($date['depart_date']))) ?></td></tr>
  <?php endif ?>
  <?php if (($enquiry['tier'] ?? '') !== ''): ?>
  <tr><th>Service</th><td><?= e($enquiry['tier']) ?> · <?= e($enquiry['room']) ?> · <?= e($enquiry['payment']) ?></td></tr>
  <?php endif ?>
</table>

<h2>What it costs</h2>
<table class="money">
  <tr><th>Total for the party</th><td><?= e(App\Support\Money::format($total)) ?></td></tr>
  <tr><th>Received so far</th><td><?= e(App\Support\Money::format($paidSoFar)) ?></td></tr>
  <tr class="total"><th>Still to pay</th><td><?= e(App\Support\Money::format($outstanding)) ?></td></tr>
</table>
<p class="note">
  Your price was worked out at <?= e((string)(float)($enquiry['rate_used'] ?? 0)) ?> Sri Lankan rupees
  to the Saudi riyal<?php if (!empty($enquiry['total_sar'])): ?>, on a total of
  <?= number_format((int)$enquiry['total_sar']) ?> riyals<?php endif ?>.
  The rupee figure can move with the exchange rate until the balance is settled.
</p>

<h2>What happens next</h2>
<ol>
  <li>We will ask for a copy of every traveller's passport. The name must match it exactly.</li>
  <li>We arrange the visa, the hotels and the transport, and send you the details.</li>
  <li>We contact you about two weeks before departure with the meeting point and time.</li>
  <li>Keep this sheet and your booking number <b><?= e($enquiry['reference']) ?></b> — quote it whenever you call.</li>
</ol>

<?php if (($enquiry['notes'] ?? '') !== ''): ?>
<h2>What you told us</h2>
<p class="note"><?= e($enquiry['notes']) ?></p>
<?php endif ?>

<div class="sign">
  <div>For <?= e($company) ?></div>
  <div>Date</div>
</div>

<footer>
  <?= e($company) ?><?php if (!empty($offices['licence'])): ?> · <?= e($offices['licence']) ?><?php endif ?>.
  <?php if ($paidSoFar === 0): ?>
    This sheet confirms your booking, not a payment. Keep it safe.
  <?php else: ?>
    This sheet confirms your booking and the payments received so far.
    It is not a tax invoice; the office gives a receipt for each payment. Keep it safe.
  <?php endif ?>
</footer>
</body>
</html>
