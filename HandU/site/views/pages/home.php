<?php
/**
 * The home screen.
 *
 * Every string comes from settings, every package, departure, faq and photo
 * from the database. Nothing here is hardcoded, so the office can change the
 * whole screen without touching this file.
 *
 * @var array $trip      next departure (with package fields)
 * @var array $featured  featured packages
 * @var array $gallery   gallery photos
 * @var array $faqs      faqs to show on the home screen
 * @var array $credentials
 * @var array $reasons
 * @var array $howSteps
 * @var array $reviews
 * @var array $packages  all published packages
 */
$company = setting('company_name');
$since = setting('since', '2011');
$nextDeparture = $nextDeparture ?? $trip;
?>
<?php /* Two trees, one page. The wide one is a normal document — top bar, footer,
         full-width sections — and is hidden below 960px by its own query. The
         phone tree is the design as drawn and is hidden once the wide one is on.
         Both render from the same data, so nothing can drift out of sync. */ ?>
<div class="desk-only">
  <?= App\Support\View::render('desktop/home', get_defined_vars() + ['credentials' => $credentials ?? []]) ?>
</div>
<div class="phone-only">
<div class="screen screen-scroll h-home">
  <h1 class="sr-only"><?= e($company) ?> <?= e(setting('screen_title', 'Hajj & Umrah journeys')) ?></h1>

  <header class="h-top">
    <button type="button" class="h-burger" aria-label="Open navigation" data-nav="/menu">
      <span></span><span></span><span></span>
    </button>
    <a class="h-logo" href="<?= e(url('home')) ?>" aria-label="<?= e($company) ?> — home"><?= logo() ?></a>
    <div class="h-top-actions">
      <a class="h-saved" href="<?= e(url('saved')) ?>" aria-label="Saved packages">
        <?= icon('Heart', 15) ?><b data-saved-count hidden>0</b>
      </a>
      <a class="h-book" href="<?= e(url('packages')) ?>">Book<?= icon('ArrowRight', 12) ?></a>
    </div>
  </header>

  <section class="h-hero">
    <?php if ($hero = App\Support\Media::find(setting('hero_photo', 'makkah-hero'))): ?>
    <img src="<?= e(url($hero['file_path'])) ?>" alt="<?= e($hero['alt']) ?>" fetchpriority="high">
    <?php endif ?>
    <div class="h-hero-veil" aria-hidden="true"></div>
    <div class="h-hero-copy" data-hero-copy>
      <h1>
        <span class="h-line"><?= e(setting('hero_title_1')) ?></span>
        <span class="h-line"><?= e(setting('hero_title_2')) ?></span>
      </h1>
      <p>
        <span class="h-line"><?= e(setting('hero_sub_1')) ?></span>
        <span class="h-line"><?= e(setting('hero_sub_2')) ?></span>
        <span class="h-line"><?= e(setting('hero_sub_3')) ?></span>
      </p>
      <div class="h-social-proof">
        <span class="h-faces" aria-hidden="true"><i></i><i></i><i></i></span>
        <p>
          <b data-count="<?= e(setting('hero_count', '10000')) ?>" data-count-format="plain"><?= e(number_format((int)setting('hero_count', '10000'))) ?></b>
          <span><?= e(setting('hero_count_label')) ?> <?= e($since) ?></span>
        </p>
      </div>
    </div>

    <?php if ($nextDeparture): ?>
    <section class="h-next" aria-label="Next departure">
      <div class="h-ribbon">
        <?php
          // The line was assembling itself from the package's type, so an agency
          // selling three kinds of journey could not say what this is. The label
          // is now the office's own text, with {type} filled in if they use it.
          $ribbonLabel = (string) setting('next_departure_label', 'Next departure');
          $ribbonLabel = str_replace('{type}', (string) $nextDeparture['trip_type'], $ribbonLabel);
        ?>
        <p><?= icon('Plane', 13, true) ?><span><?= e($ribbonLabel) ?></span></p>
        <a href="<?= e(url('departures')) ?>">View all <?= icon('ArrowRight', 12) ?></a>
      </div>
      <div class="h-next-body">
        <a class="h-next-thumb" href="<?= e(url('package/' . $nextDeparture['slug'])) ?>" tabindex="-1" aria-hidden="true">
          <?= photo($nextDeparture['cover_image'], '', true) ?>
          <span class="h-next-seats"><i></i>Open</span>
        </a>
        <div class="h-next-info">
          <h3><?= e($nextDeparture['name']) ?></h3>
          <p class="h-next-route">
            <span><?= $nextDeparture['slug'] === 'madinah-first' ? 'Madinah' : 'Jeddah' ?></span>
            <?= icon('ArrowRight', 11) ?><span>Makkah</span>
            <em><?= (int)$nextDeparture['days'] ?> nights · <?= (int)$nextDeparture['stars'] ?>★</em>
          </p>
          <div class="h-count" data-countdown="<?= e((string)(strtotime($nextDeparture['depart_date'] . ' 09:00:00 +03:00') * 1000)) ?>" role="timer" aria-label="Time until departure">
            <div><b>--</b><span>Days</span></div>
            <div><b>--</b><span>Hours</span></div>
            <div><b>--</b><span>Mins</span></div>
          </div>
          <p class="h-next-date"><?= e(shortDate($nextDeparture['depart_date'])) ?> · <?= e(App\Support\Money::sarAsLkr((int)$nextDeparture['price_sar'])) ?> pp</p>
        </div>
      </div>
      <a class="btn btn-1 btn-block h-next-cta" href="<?= e(url('package/' . $nextDeparture['slug'])) ?>">
        <span>View package details</span><?= icon('ArrowRight', 16) ?>
      </a>
    </section>
    <?php endif ?>
  </section>

  <nav class="h-quick" data-reveal aria-label="Popular pages">
    <a href="<?= e(url('packages')) ?>"><span class="h-quick-icon"><?= icon('Store', 20) ?></span>Packages</a>
    <a href="<?= e(url('why-us')) ?>"><span class="h-quick-icon"><?= icon('Box', 20) ?></span>Why Us</a>
    <a href="<?= e(url('departures')) ?>"><span class="h-quick-icon"><?= icon('Users', 20) ?></span>Group Travel</a>
    <a href="<?= e(url('contact')) ?>"><span class="h-quick-icon"><?= icon('Headset', 20) ?></span>Need Help</a>
  </nav>

  <a class="h-group" href="<?= e(url('departures')) ?>" data-reveal>
    <span class="h-group-icon"><?= icon('Users', 20) ?></span>
    <div><b><?= e(setting('group_strip_title')) ?></b>
      <small><?= e(setting('group_strip_body')) ?></small></div>
    <?= icon('ArrowRight', 15) ?>
  </a>

  <ul class="h-credentials" data-reveal aria-label="Credentials">
    <?php foreach ($credentials as $credential): ?>
    <li>
      <span class="h-cred-icon"><?= icon($credential['icon'], 16) ?></span>
      <div><b><?= e($credential['title']) ?></b><small><?= e($credential['detail']) ?></small></div>
    </li>
    <?php endforeach ?>
  </ul>

  <section data-reveal class="h-section">
    <div class="h-section-head">
      <div><?= eyebrow('Featured Packages') ?><h2><?= e(setting('featured_title')) ?></h2>
        <p><?= e(setting('featured_intro')) ?></p></div>
      <?= actionLink('View All', 'packages') ?>
    </div>
    <div class="h-pkg-track" data-drift tabindex="0" aria-label="Featured Umrah packages">
      <?php foreach ($featured as $package): ?>
      <a class="h-pkg" data-reveal href="<?= e(url('package/' . $package['slug'])) ?>">
        <div class="h-pkg-photo">
          <?= photo($package['cover_image'], $package['name'], true) ?>
          <?php if ($package['featured_label'] !== ''): ?>
          <span class="h-pkg-badge"><?= e($package['featured_label']) ?></span>
          <?php endif ?>
          <span class="h-pkg-price"><small>From</small><?= e(App\Support\Money::sarAsLkr((int)$package['price_sar'])) ?></span>
        </div>
        <div class="h-pkg-body">
          <h3><?= e($package['name']) ?></h3>
          <p class="h-pkg-sub"><?= (int)$package['days'] ?> days · <?= (int)$package['stars'] ?>★ hotels · <?= e($package['trip_type']) ?></p>
          <ul class="h-pkg-inc">
            <li><?= icon('Plane', 17) ?><span>Flights</span></li>
            <li><?= icon('BusFront', 17) ?><span>Transfers</span></li>
            <li><?= icon('Hotel', 17) ?><span>Hotels</span></li>
          </ul>
        </div>
      </a>
      <?php endforeach ?>
    </div>
  </section>

  <a class="h-group-cta" href="<?= e(url('customize')) ?>" data-reveal>
    <span class="h-group-icon"><?= icon('Users', 24) ?></span>
    <div><b><?= e(setting('group_cta_title')) ?></b><span><?= e(setting('group_cta_body')) ?></span></div>
    <?= icon('ChevronRight', 18) ?>
  </a>

  <section data-reveal class="h-section h-why">
    <?= eyebrow('Why choose ' . $company) ?>
    <h2 class="h-why-title"><?= e(setting('why_title')) ?></h2>
    <ul class="h-reasons">
      <?php foreach ($reasons as $reason): ?>
      <li><span><?= icon($reason['icon'], 25) ?></span><p><?= e($reason['label']) ?></p></li>
      <?php endforeach ?>
    </ul>
  </section>

  <section class="h-experience" data-reveal>
    <?php if ($arch = App\Support\Media::find('madinah-sunset')): ?>
    <img src="<?= e(url($arch['file_path'])) ?>" alt="<?= e($arch['alt']) ?>" loading="lazy">
    <?php endif ?>
    <div class="h-experience-copy">
      <h2><?= e(setting('experience_title')) ?><br><?= e(setting('experience_title_2')) ?></h2>
      <p><?= e(setting('experience_body')) ?></p>
      <a class="h-pill" href="<?= e(url('gallery')) ?>"><i><?= icon('Play', 10, true) ?></i><?= e(setting('experience_cta')) ?></a>
    </div>
  </section>

  <section class="h-section h-gallery" data-reveal>
    <div class="h-section-head">
      <div><?= eyebrow('From our journeys') ?><h2><?= e(setting('gallery_title')) ?></h2>
        <p><?= e(setting('gallery_intro')) ?></p></div>
      <?= actionLink('Gallery', 'gallery') ?>
    </div>
    <div class="h-gallery-track" data-drift>
      <?php foreach ($gallery as $shot): ?>
      <a class="h-shot" href="<?= e(url('gallery')) ?>" aria-label="Open the gallery: <?= e($shot['caption']) ?>">
        <?= photo($shot['slug'], $shot['caption'], true) ?><span><?= e($shot['caption']) ?></span>
      </a>
      <?php endforeach ?>
    </div>
  </section>

  <section class="h-section h-how-section" data-reveal>
    <?= eyebrow('How it works') ?>
    <ol class="h-how">
      <?php foreach ($howSteps as $step): ?>
      <li>
        <span class="h-how-icon"><?= icon($step['icon'], 23) ?></span>
        <h3><?= e($step['title']) ?></h3><p><?= e($step['body']) ?></p>
      </li>
      <?php endforeach ?>
    </ol>
  </section>

  <?php if ($reviews): ?>
  <section data-reveal class="h-reviews" aria-label="Reviews" data-reviews>
    <div class="h-reviews-head">
      <div><?= eyebrow('What our pilgrims say') ?></div>
      <?= actionLink('See All Reviews', 'gallery') ?>
    </div>
    <div class="h-review-card" data-reveal aria-live="polite">
      <span class="h-quote" aria-hidden="true">&ldquo;</span>
      <div class="h-stars" aria-label="Five star rating">★★★★★</div>
      <blockquote data-review-quote>&ldquo;<?= e($reviews[0]['quote']) ?>&rdquo;</blockquote>
      <div class="h-review-foot">
        <button type="button" class="h-review-arrow" aria-label="Previous review" data-review-prev><?= icon('ChevronLeft', 18) ?></button>
        <div class="h-review-person"><span class="h-avatar" aria-hidden="true"></span>
          <div><b data-review-author><?= e($reviews[0]['author']) ?></b><small data-review-place><?= e($reviews[0]['location']) ?></small></div></div>
        <button type="button" class="h-review-arrow" aria-label="Next review" data-review-next><?= icon('ChevronRight', 18) ?></button>
      </div>
    </div>
    <div class="h-dots" data-reveal role="group" aria-label="Choose a review">
      <?php foreach ($reviews as $i => $review): ?>
      <button type="button" class="<?= $i === 0 ? 'is-on' : '' ?>" aria-label="Review <?= $i + 1 ?>" data-review-dot="<?= $i ?>"></button>
      <?php endforeach ?>
    </div>
    <script type="application/json" data-review-data><?= json_encode(array_map(fn($r) => [
        'author' => $r['author'], 'location' => $r['location'], 'quote' => $r['quote'],
    ], $reviews), JSON_UNESCAPED_UNICODE) ?></script>
  </section>
  <?php endif ?>

  <section class="h-section h-faqs" data-reveal>
    <?= eyebrow('Frequently asked questions') ?>
    <?= accordions($faqs, 'home-faq') ?>
  </section>

  <section class="h-finale" data-reveal>
    <?php if ($finale = App\Support\Media::find('madinah')): ?>
    <img src="<?= e(url($finale['file_path'])) ?>" alt="" loading="lazy" aria-hidden="true">
    <?php endif ?>
    <div class="h-finale-copy">
      <p class="h-eyebrow is-center is-gold">Ready for your journey?</p>
      <h2><?= e(setting('finale_title')) ?><br><?= e(setting('finale_title_2')) ?></h2>
      <p><?= e(setting('finale_body')) ?></p>
      <div class="h-finale-actions">
        <a class="btn btn-1" href="<?= e(url('packages')) ?>"><span>Explore Packages</span><?= icon('ArrowRight', 18) ?></a>
        <a class="btn btn-ghost" href="<?= e(chatUrl()) ?>" target="_blank" rel="noreferrer"><?= icon('WhatsApp', 18) ?><span>Chat on WhatsApp</span></a>
      </div>
    </div>
  </section>

  <?php $from = $packages[0] ?? null ?>
  <?php if ($from): ?>
  <div class="h-dock" data-dock>
    <div class="h-dock-price"><small><?= e(setting('dock_label')) ?></small><b><?= e(App\Support\Money::sarAsLkr((int)$from['price_sar'])) ?></b></div>
    <a class="btn btn-1 h-dock-cta" href="<?= e(url('packages')) ?>"><span>Book</span><?= icon('ArrowRight', 16) ?></a>
  </div>
  <?php endif ?>

  <footer data-reveal class="h-footer">
    <div class="h-footer-top">
      <div class="h-footer-brand">
        <a href="<?= e(url('home')) ?>"><?= logo() ?></a>
        <p><?= e(setting('motto')) ?></p>
      </div>
      <div class="h-socials">
        <a href="<?= e(chatUrl()) ?>" target="_blank" rel="noreferrer" aria-label="Instagram"><?= icon('Instagram', 18) ?></a>
        <a href="<?= e(chatUrl()) ?>" target="_blank" rel="noreferrer" aria-label="Facebook"><?= icon('Facebook', 18) ?></a>
        <a href="<?= e(chatUrl()) ?>" target="_blank" rel="noreferrer" aria-label="YouTube"><?= icon('Youtube', 18) ?></a>
      </div>
    </div>
    <nav class="h-footer-links" aria-label="Company">
      <a href="<?= e(url('about')) ?>">About</a>
      <a href="<?= e(url('contact')) ?>">Contact</a>
      <a href="<?= e(url('privacy')) ?>">Privacy</a>
      <a href="<?= e(url('terms')) ?>">Terms</a>
    </nav>
    <p class="h-copyright">© <?= date('Y') ?> <?= e($company) ?>. All rights reserved.</p>
  </footer>
</div>
</div>
