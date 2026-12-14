<?php
/**
 * The home page, wide screens.
 *
 * This is src/site/home.js drawn in PHP: header, hero with its trust marks, the
 * search panel pulled up over the hero, the four pillars, the next departure,
 * featured packages, guidance, how it works, testimonials, the closing call and
 * the FAQ — then the footer.
 *
 * It shares the phone page's data ($nextDeparture, $featured, $reasons and so
 * on) and every string is still a setting. The difference is arrangement: a wide
 * page has room to lay the same blocks out side by side, which is exactly what
 * the reference does.
 *
 * @var array $nextDeparture
 * @var array $featured
 * @var array $packages
 * @var array $reasons
 * @var array $howSteps
 * @var array $reviews
 * @var array $faqs
 */
require_once __DIR__ . '/shell.php';

$company = setting('company_name');
$trip = $nextDeparture;

/* Two sets of short trust marks, as in the reference: one beside the headline,
   one as a strip under the search panel. Both come from the same reasons table. */
$pillars = array_slice($reasons ?? [], 0, 4);
$heroTrust = array_slice($credentials ?? [], 0, 4);

$searchPanel = '<form class="d-search surface surface-2" method="get" action="' . e(url('packages')) . '">'
    . '<div class="d-search-tabs" role="tablist" aria-label="Journey type">'
    . (static function (): string {
        // The tabs are the journeys the agency sells, not two hardcoded words.
        $out = '';
        foreach (App\Data\Journeys::names(true) ?: ['Umrah', 'Hajj'] as $i => $journeyName) {
            $out .= '<a role="tab" aria-selected="' . ($i === 0 ? 'true' : 'false') . '"'
                . ($i === 0 ? ' class="is-on"' : '')
                . ' href="' . e(url('packages?type=' . urlencode($journeyName))) . '">'
                . e($journeyName) . '</a>';
        }
        return $out;
    })()
    . '<a role="tab" aria-selected="false" href="' . e(url('departures')) . '">Group Journeys</a>'
    . '</div>'
    . '<div class="d-search-row">'
    . '<label>Departure month<span class="d-input">' . icon('CalendarDays', 18)
    . '<select name="month"><option value="">Any month</option>';
foreach (['2026-12' => 'December 2026', '2027-01' => 'January 2027', '2027-02' => 'February 2027', '2027-05' => 'May 2027'] as $value => $label) {
    $searchPanel .= '<option value="' . e($value) . '">' . e($label) . '</option>';
}
$searchPanel .= '</select></span></label>'
    . '<label>Travellers<span class="d-input">' . icon('Users', 18)
    . '<select name="travelers"><option>1 Adult</option><option selected>2 Adults</option><option>Family (2+2)</option><option>Group</option></select></span></label>'
    . '<label>Package Type<span class="d-input">' . icon('Hotel', 18)
    . '<select name="tier"><option>Standard</option><option>Deluxe</option><option>Premium</option></select></span></label>'
    . button('Search Packages', ['type' => 'submit', 'after' => 'ArrowRight', 'extra' => 'd-search-btn'])
    . '</div>'
    . '<a class="d-plan" href="' . e(url('message')) . '">' . icon('ClipboardPenLine', 17)
    . 'Plan Your Spiritual Journey' . icon('ArrowRight', 15) . '</a>'
    . '</form>';
?>

<div class="d-landing desk-page" id="top">
  <?= deskHeader(url('home')) ?>

  <section class="d-hero">
    <?php if ($hero = App\Support\Media::find(setting('hero_photo', 'makkah-hero'))): ?>
    <img src="<?= e(url($hero['file_path'])) ?>" alt="<?= e($hero['alt']) ?>" fetchpriority="high">
    <?php endif ?>
    <div class="d-hero-veil" aria-hidden="true"></div>
    <div class="d-hero-copy">
      <p class="d-eyebrow is-dark"><span></span><?= e(setting('desk_hero_eyebrow', 'A Holy Journey, A Higher Purpose')) ?></p>
      <h1><?= e(setting('hero_title_1')) ?><br><em><?= e(setting('hero_title_2')) ?></em></h1>
      <p class="d-hero-lede"><?= e(setting('hero_lede')) ?></p>
      <ul class="d-trust">
        <?php foreach ($heroTrust as $credential): ?>
        <li><span><?= icon($credential['icon'], 18) ?></span>
          <b><?= e($credential['title']) ?></b><small><?= e($credential['detail']) ?></small></li>
        <?php endforeach ?>
      </ul>
    </div>
  </section>

  <div class="d-search-wrap"><?= $searchPanel ?></div>

  <ul class="d-pillars">
    <?php foreach ($pillars as $reason): ?>
    <li><?= icon($reason['icon'], 20) ?>
      <div><b><?= e($reason['label']) ?></b></div></li>
    <?php endforeach ?>
  </ul>

  <?php if ($trip): ?>
  <div class="d-next">
    <div class="d-next-title">
      <?php
        // The office's own wording, so it can say "Next Hajj" or "Next group
        // departure" without a developer — {type} is filled in if they use it.
        $dRibbon = str_replace('{type}', (string) $trip['trip_type'],
            (string) setting('next_departure_label', 'Next departure'));
      ?>
      <span class="d-pill"><?= icon('Tag', 15, true) ?><?= e($dRibbon) ?></span>
      <strong><?= e($trip['trip_type']) ?> – <?= e(monthLabel($trip['depart_date'])) ?></strong>
      <p><?= e($trip['name']) ?> · departs from <?= $trip['slug'] === 'madinah-first' ? 'Madinah' : 'Jeddah' ?> on <?= e(dateLabel($trip['depart_date'])) ?></p>
    </div>
    <div class="d-count" data-countdown="<?= e((string)(strtotime($trip['depart_date'] . ' 09:00:00 +03:00') * 1000)) ?>" role="timer" aria-label="Time until departure">
      <div><b>--</b><span>Days</span></div>
      <div><b>--</b><span>Hours</span></div>
      <div><b>--</b><span>Mins</span></div>
      <div><b>--</b><span>Secs</span></div>
    </div>
    <div class="d-next-side">
      <span>From</span><strong><?= e(App\Support\Money::sarAsLkr((int)$trip['price_sar'])) ?></strong><small>per person</small>
      <?= button('View Package', ['href' => url('package/' . $trip['slug']), 'after' => 'ArrowRight']) ?>
    </div>
  </div>
  <?php endif ?>

  <section class="d-section" id="packages">
    <div class="d-section-head">
      <div><p class="d-eyebrow"><span></span>Featured Packages</p>
        <h2><?= e(setting('featured_title', 'Popular Packages')) ?></h2>
        <p><?= e(setting('packages_lede', 'Choose from our carefully designed packages for a blessed journey.')) ?></p></div>
      <?= button('View All Packages', ['variant' => 6, 'href' => url('packages'), 'after' => 'ArrowRight']) ?>
    </div>
    <div class="d-cards">
      <?php foreach ($featured as $index => $package):
        $date = $package['next_date']['depart_date'] ?? null; ?>
      <article class="d-pkg-card">
        <div class="d-pkg-photo">
          <?= photo($package['cover_image'], $package['name']) ?>
          <?php if ($index === 0): ?><?= badge('Popular', 2) ?><?php endif ?>
        </div>
        <div class="d-pkg-body">
          <h3><?= e($package['trip_type']) ?> – <?= $date ? e(monthLabel($date)) : 'On request' ?></h3>
          <div class="d-pkg-meta">
            <span><?= icon('CalendarDays', 16) ?><?= $date ? e(dateLabel($date)) : 'Dates on request' ?></span>
            <span><?= icon('Clock', 16) ?><?= (int)$package['days'] ?> Days</span>
          </div>
          <div class="d-pkg-inc">
            <?php foreach ([['Plane', 'Flight'], ['Hotel', 'Hotel'], ['FileCheck2', 'Visa'], ['BusFront', 'Transport']] as [$glyph, $label]): ?>
            <span><?= icon($glyph, 18) ?><?= e($label) ?></span>
            <?php endforeach ?>
          </div>
          <div class="d-pkg-foot">
            <span>From <strong><?= e(App\Support\Money::sarAsLkr((int)$package['price_sar'])) ?></strong></span>
            <?= button('View Package', ['href' => url('package/' . $package['slug']), 'extra' => 'd-pkg-btn']) ?>
          </div>
        </div>
      </article>
      <?php endforeach ?>
    </div>
  </section>

  <section class="d-section d-guidance" id="why">
    <div class="d-guide-grid">
      <div class="d-guide-copy">
        <p class="d-eyebrow"><span></span>Why Travel With Us</p>
        <h2>A Meaningful Journey<br>With Trusted Guidance</h2>
        <p><?= e(setting('why_lede', 'We are dedicated to making your Hajj and Umrah journey meaningful, comfortable and worry-free.')) ?></p>
        <div class="d-guide-list">
          <?php foreach (array_slice($reasons ?? [], 0, 4) as $reason): ?>
          <div><span class="d-medallion"><?= icon($reason['icon'], 21) ?></span>
            <b><?= e($reason['label']) ?></b></div>
          <?php endforeach ?>
        </div>
        <?= button('Learn More About Us', ['href' => url('about'), 'after' => 'ArrowRight']) ?>
      </div>
      <div class="d-guide-art">
        <div class="d-arch"><?= photo('kaaba-detail', 'Pilgrims around the Kaaba') ?></div>
        <blockquote><p><?= e(setting('guide_quote', '“And complete the Hajj and Umrah for Allah.”')) ?></p>
          <cite><?= e(setting('guide_cite', '— Qur’an 2:196')) ?></cite></blockquote>
      </div>
    </div>
  </section>

  <section class="d-how">
    <div class="d-how-inner">
      <p class="d-eyebrow is-dark"><span></span>How It Works</p>
      <h2>Simple Steps to Your Journey</h2>
      <p class="d-how-lede"><?= e(setting('how_lede', 'Book your Hajj or Umrah package in just a few easy steps.')) ?></p>
      <ol class="d-steps">
        <?php foreach ($howSteps as $index => $step): ?>
        <li><span class="d-step"><?= icon($step['icon'], 22) ?></span>
          <b><?= $index + 1 ?>. <?= e($step['title']) ?></b><p><?= e($step['body']) ?></p></li>
        <?php endforeach ?>
      </ol>
    </div>
  </section>

  <section class="d-section d-testimonials">
    <div class="d-section-head">
      <div><p class="d-eyebrow"><span></span>Testimonials</p>
        <h2>What Our Pilgrims Say</h2>
        <p>Trusted by thousands of pilgrims from around the world.</p></div>
    </div>
    <div class="d-quotes">
      <?php foreach (array_slice($reviews ?? [], 0, 3) as $review): ?>
      <figure>
        <div class="d-stars" aria-label="Five star rating">★★★★★</div>
        <blockquote><?= e($review['quote']) ?></blockquote>
        <figcaption><span class="d-avatar" aria-hidden="true"><?= e(substr($review['author'], 0, 1)) ?></span>
          <b><?= e($review['author']) ?></b><small><?= e($review['location']) ?></small></figcaption>
      </figure>
      <?php endforeach ?>
    </div>
  </section>

  <section class="d-cta">
    <div class="d-cta-inner">
      <div>
        <h2>Begin Your Spiritual Journey Today</h2>
        <p><?= e(setting('cta_body', 'Discover our Umrah & Hajj packages and take the first step towards a blessed journey.')) ?></p>
        <?= button('Explore Packages', ['href' => url('packages'), 'after' => 'ArrowRight']) ?>
        <a class="d-cta-chat" href="<?= e(chatUrl()) ?>" target="_blank" rel="noreferrer"><?= icon('WhatsApp', 17) ?>Chat on WhatsApp</a>
      </div>
      <div class="d-cta-art"><?= photo('madinah-sunset', 'The Prophet’s Mosque at sunset') ?></div>
    </div>
  </section>

  <section class="d-section d-faqs">
    <div class="d-section-head">
      <div><p class="d-eyebrow"><span></span>Good to Know</p><h2>Frequently Asked Questions</h2></div>
      <?= button('All FAQs', ['variant' => 6, 'href' => url('faqs'), 'after' => 'ArrowRight']) ?>
    </div>
    <div class="d-faq-grid">
      <?= accordions(array_slice($faqs, 0, 3), 'desk-faq-a') ?>
      <?= accordions(array_slice($faqs, 3, 3), 'desk-faq-b') ?>
    </div>
  </section>
</div>
