import { html, nothing } from 'lit-html'
import { faqs, gallery } from '../content.js'
import {
  bookingLeadTime, company, credentials, departureTime, groupTrips, money, nextSlot, packages, priceOf, shortDate,
} from '../catalog.js'
import { accordions, actionLink, icon, imagePath, logo, ornament, photo, tile } from '../ui.js'
import { chatUrl, go, phoneUrl, refresh, state } from '../state.js'
import { detailUrl } from './packages.js'

export function splash() {
  return html`<section class="splash">
    <img class="splash-image" src=${imagePath('splash-night')} alt="Pilgrims at the Kaaba in Makkah at twilight" fetchpriority="high" />
    <div class="splash-glow" aria-hidden="true"></div>
    ${logo('night')}
    <div class="splash-copy">
      <h1>Your Journey.<span>Our Responsibility.</span></h1>
      <p>Trusted Hajj &amp; Umrah services<br />for a spiritual journey of a lifetime.</p>
    </div>
    <div class="splash-open">
      <a class="btn btn-1 btn-lg btn-block" href="/home"><span>Explore Packages</span>${icon('ArrowRight', 20)}</a>
    </div>
    ${ornament()}
  </section>`
}

/* ---------------------------------------------------------------- countdown */

const timerLabels = ['Days', 'Hours', 'Mins']
function timeParts(timestamp) {
  const seconds = Math.max(0, Math.floor((timestamp - Date.now()) / 1000))
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60]
    .map(unit => String(unit).padStart(2, '0'))
}
// Only the visible clock changes on each tick.
export function updateCountdown() {
  const clock = document.querySelector('[data-countdown]')
  if (!clock) return
  const timestamp = Number(clock.dataset.countdown)
  if (timestamp <= Date.now() + bookingLeadTime) { refresh(); return }
  const parts = timeParts(timestamp)
  clock.querySelectorAll('b').forEach((b, i) => { if (b.textContent !== parts[i]) b.textContent = parts[i] })
}

/* ------------------------------------------------------------------ pieces */

// Section label: a short gold rule, then spaced gold capitals.
function eyebrow(label, extra = '') {
  return html`<p class=${`h-eyebrow ${extra}`}><i aria-hidden="true"></i>${label}</p>`
}

// The four circular shortcuts under the departure card.
const shortcuts = [
  ['Packages', 'Store', '/packages'],
  ['Why Us', 'Box', '/why-us'],
  ['Group Travel', 'Users', '/departures'],
  ['Need Help', 'Headset', '/contact'],
]
function quickLinks() {
  return html`<nav class="h-quick" data-reveal aria-label="Popular pages">
    ${shortcuts.map(([label, glyph, href]) => html`<a href=${href}>
      <span class="h-quick-icon">${icon(glyph, 20)}</span>${label}
    </a>`)}
  </nav>`
}

// The next departure, set as a compact ticket: a gold ribbon, the photograph and
// route side by side, a slim countdown inside the same band and one clear action.
function departureCard(trip) {
  if (!trip) return nothing
  const { pkg, date } = trip
  const departure = departureTime(date)
  const city = pkg.id === 'madinah-first' ? 'Madinah' : 'Jeddah'
  return html`<section class="h-next" aria-label="Next departure">
    <div class="h-ribbon">
      <p>${icon('Plane', 13, true)}<span>Next ${pkg.type} departure</span></p>
      <a href="/departures">View all ${icon('ArrowRight', 12)}</a>
    </div>
    <div class="h-next-body">
      <a class="h-next-thumb" href=${detailUrl(pkg, date)} tabindex="-1" aria-hidden="true">
        ${photo(pkg.cover, '', true)}
        <span class="h-next-seats"><i></i>Open</span>
      </a>
      <div class="h-next-info">
        <h3>${pkg.name}</h3>
        <p class="h-next-route">
          <span>${city}</span>${icon('ArrowRight', 11)}<span>Makkah</span>
          <em>${pkg.days} nights · ${pkg.stars}★</em>
        </p>
        <div class="h-count" data-countdown=${departure} role="timer" aria-label="Time until departure">
          ${timeParts(departure).map((value, i) => html`<div><b .textContent=${value}></b><span>${timerLabels[i]}</span></div>`)}
        </div>
        <p class="h-next-date">${shortDate(date)} · ${money(priceOf(pkg))} pp</p>
      </div>
    </div>
    <a class="btn btn-1 btn-block h-next-cta" href=${detailUrl(pkg, date)}>
      <span>View package details</span>${icon('ArrowRight', 16)}
    </a>
  </section>`
}

// Photo-forward package card: the photograph carries the badge and the price,
// the body is stripped back to the name, one fact and what is included.
function packageCard(pkg, { label, href } = {}) {
  const includes = [['Plane', 'Flights'], ['BusFront', 'Transfers'], ['Hotel', 'Hotels']]
  return html`<a class="h-pkg" data-reveal href=${href || detailUrl(pkg, nextSlot(pkg)?.date)}>
    <div class="h-pkg-photo">
      ${photo(pkg.cover, pkg.name, true)}
      ${label ? html`<span class="h-pkg-badge">${label}</span>` : nothing}
      <span class="h-pkg-price"><small>From</small>${money(priceOf(pkg))}</span>
    </div>
    <div class="h-pkg-body">
      <h3>${pkg.name}</h3>
      <p class="h-pkg-sub">${pkg.days} days · ${pkg.stars}★ hotels · ${pkg.type}</p>
      <ul class="h-pkg-inc">
        ${includes.map(([glyph, name]) => html`<li>${icon(glyph, 17)}<span>${name}</span></li>`)}
      </ul>
    </div>
  </a>`
}
function featuredPackages() {
  const umrah = packages.filter(pkg => pkg.type === 'Umrah')
  const chosen = [
    umrah.find(pkg => pkg.id === 'classic-umrah'),
    umrah.find(pkg => pkg.id === 'madinah-first'),
    umrah.find(pkg => pkg.id === 'signature-umrah'),
  ].filter(Boolean)
  const labels = ['Most Popular', 'Family Friendly', 'Small Group']
  return html`<div class="h-pkg-track" data-drift tabindex="0" aria-label="Featured Umrah packages">
    ${chosen.map((pkg, i) => packageCard(pkg, { label: labels[i] }))}
  </div>`
}

// The four "why choose us" medallions.
const reasons = [
  ['Diamond', 'Trusted & Experienced'],
  ['ShieldCheck', 'Transparent Pricing'],
  ['Users', 'Dedicated Support'],
  ['Heart', 'Thousands of Happy Pilgrims'],
]
function reasonsGrid() {
  return html`<ul class="h-reasons">
    ${reasons.map(([glyph, label]) => html`<li><span>${icon(glyph, 25)}</span><p>${label}</p></li>`)}
  </ul>`
}

// Four steps joined by a dashed rule, the last one open-ended.
const howSteps = [
  ['Search', 'Search', 'Choose your dates and package'],
  ['ClipboardList', 'Book', 'Confirm and pay securely'],
  ['Briefcase', 'Prepare', 'Get guidance and support'],
  ['Plane', 'Travel', 'Begin your blessed journey'],
]
function howItWorks() {
  return html`<ol class="h-how">
    ${howSteps.map(([glyph, title, text]) => html`<li>
      <span class="h-how-icon">${icon(glyph, 23)}</span>
      <h3>${title}</h3><p>${text}</p>
    </li>`)}
  </ol>`
}

// The testimonial carousel: one card at a time, arrows and dots underneath.
const reviews = [
  ['Aisha K.', 'Colombo', 'Everything was well organized from start to finish. The team was very supportive and made our Umrah journey truly memorable.'],
  ['Mohammed R.', 'Saudi Arabia', 'Excellent service and great value. The hotels, transport and support were beyond our expectations. Highly recommended!'],
  ['Yusuf M.', 'Malaysia', 'A truly spiritual and hassle-free experience. May Allah reward the entire team for their dedication.'],
  ['Fatima S.', 'Colombo', 'A calm, well-paced itinerary with time for worship. Our guide answered every question with patience and care.'],
]
function testimonial() {
  const i = Math.min(state.reviewIndex || 0, reviews.length - 1)
  const [name, place, quote] = reviews[i]
  return html`<section data-reveal class="h-reviews" aria-label="Reviews">
    <div class="h-reviews-head">
      <div>${eyebrow('What our pilgrims say')}</div>
      ${actionLink('See All Reviews', '/gallery')}
    </div>
    <div class="h-review-card" data-reveal aria-live="polite">
      <span class="h-quote" aria-hidden="true">“</span>
      <div class="h-stars" aria-label="Five star rating">${'★★★★★'}</div>
      <blockquote>“${quote}”</blockquote>
      <div class="h-review-foot">
        <button type="button" class="h-review-arrow" aria-label="Previous review" @click=${() => changeReview(-1)}>${icon('ChevronLeft', 18)}</button>
        <div class="h-review-person"><span class="h-avatar" aria-hidden="true"></span><div><b>${name}</b><small>${place}</small></div></div>
        <button type="button" class="h-review-arrow" aria-label="Next review" @click=${() => changeReview(1)}>${icon('ChevronRight', 18)}</button>
      </div>
    </div>
    <div class="h-dots" data-reveal role="group" aria-label="Choose a review">
      ${reviews.map((_, n) => html`<button type="button" class=${n === i ? 'is-on' : ''} aria-label=${`Review ${n + 1}`}
        aria-current=${n === i ? 'true' : nothing} @click=${() => { state.reviewIndex = n; refresh() }}></button>`)}
    </div>
  </section>`
}
function changeReview(step) {
  const next = ((state.reviewIndex || 0) + step + reviews.length) % reviews.length
  state.reviewIndex = next
  refresh()
}

// --------------------------------------------------------------- the screen

export function home() {
  const trip = groupTrips().find(item => item.pkg.type === 'Umrah') || groupTrips()[0]
  const umrah = packages.filter(pkg => pkg.type === 'Umrah')
  const hero = umrah[0] || packages[0]
  return html`<div class="screen-scroll h-home">
    <h1 class="sr-only">Nur Al-Haram Hajj &amp; Umrah journeys</h1>

    <header class="h-top">
      <button type="button" class="h-burger" aria-label="Open navigation" @click=${() => go('/menu')}>
        <span></span><span></span><span></span>
      </button>
      <a class="h-logo" href="/home" aria-label="${company.name} — home">${logo()}</a>
      <div class="h-top-actions">
        <a class="h-saved" href="/saved" aria-label="Saved packages">
          ${icon('Heart', 15)}${state.saved.length ? html`<b>${state.saved.length}</b>` : nothing}
        </a>
        <a class="h-book" href="/packages">Book${icon('ArrowRight', 12)}</a>
      </div>
    </header>

    <section class="h-hero">
      <img src=${imagePath('makkah-hero')} alt="The Kaaba and the minarets of Masjid al-Haram at sunset" fetchpriority="high" />
      <div class="h-hero-veil" aria-hidden="true"></div>
      <div class="h-hero-copy" data-hero-copy>
        <h1><span class="h-line">A Journey</span><span class="h-line">Closer to Allah</span></h1>
        <p><span class="h-line">Trusted Umrah &amp; Hajj packages</span><span class="h-line">for a peaceful and meaningful</span><span class="h-line">experience.</span></p>
        <div class="h-social-proof">
          <span class="h-faces" aria-hidden="true"><i></i><i></i><i></i></span>
          <p><b data-count="10000" data-count-format="plain">10,000</b><span>pilgrims from Sri Lanka since ${company.since}</span></p>
        </div>
      </div>
      ${departureCard(trip)}
    </section>

    ${quickLinks()}

    <a class="h-group" href="/departures" data-reveal>
      <span class="h-group-icon">${icon('Users', 20)}</span>
      <div><b>Everyone travels as a group</b>
        <small>One coach, shared hotels and a guide for the whole party — that is what keeps the price down and the rites simple.</small></div>
      ${icon('ArrowRight', 15)}
    </a>

    <ul class="h-credentials" data-reveal aria-label="Credentials">
      ${credentials.map(([glyph, title, detail]) => html`<li>
        <span class="h-cred-icon">${icon(glyph, 16)}</span>
        <div><b>${title}</b><small>${detail}</small></div>
      </li>`)}
    </ul>

    <section data-reveal class="h-section">
      <div class="h-section-head">
        <div>${eyebrow('Featured Packages')}<h2>Popular Umrah Packages</h2>
          <p>Carefully designed for your comfort, convenience and peace of mind.</p></div>
        ${actionLink('View All', '/packages')}
      </div>
      ${featuredPackages()}
    </section>

    <a class="h-group-cta" href="/customize" data-reveal>
      <span class="h-group-icon">${icon('Users', 24)}</span>
      <div><b>Travelling with family or a group?</b><span>Get special rates and a dedicated travel expert.</span></div>
      ${icon('ChevronRight', 18)}
    </a>

    <section data-reveal class="h-section h-why">
      ${eyebrow('Why choose Nur Al-Haram')}
      <h2 class="h-why-title">Your Journey, Our Responsibility</h2>
      ${reasonsGrid()}
    </section>

    <section class="h-experience" data-reveal>
      <img src=${imagePath('madinah-sunset')} alt="A lantern and minaret seen through an arch in Madinah" loading="lazy" />
      <div class="h-experience-copy">
        <h2>More Than a Trip<br />A Spiritual Experience</h2>
        <p>We take care of every detail, so you can focus on what truly matters.</p>
        <a class="h-pill" href="/gallery"><i>${icon('Play', 10, true)}</i>Watch Our Video</a>
      </div>
    </section>

    <section class="h-section h-gallery" data-reveal>
      <div class="h-section-head">
        <div>${eyebrow('From our journeys')}<h2>Moments in the Holy Cities</h2>
          <p>Photographs from recent groups in Makkah and Madinah.</p></div>
        ${actionLink('Gallery', '/gallery')}
      </div>
      <div class="h-gallery-track" data-drift>
        ${gallery.filter(item => item[1] !== 'Our Groups').slice(0, 6).map(([image, , title]) => html`
          <a class="h-shot" href="/gallery" aria-label=${`Open the gallery: ${title}`}>
            ${photo(image, title, true)}<span>${title}</span>
          </a>`)}
      </div>
    </section>

    <section class="h-section h-how-section" data-reveal>
      ${eyebrow('How it works')}
      ${howItWorks()}
    </section>

    ${testimonial()}

    <section class="h-section h-faqs" data-reveal>
      ${eyebrow('Frequently asked questions')}
      ${accordions(faqs.slice(0, 5), 'home-faq')}
    </section>

    <section class="h-finale" data-reveal>
      <img src=${imagePath('madinah')} alt="" loading="lazy" aria-hidden="true" />
      <div class="h-finale-copy">
        <p class="h-eyebrow is-center is-gold">Ready for your journey?</p>
        <h2>Let’s Make Your<br />Umrah a Reality</h2>
        <p>Speak with our travel experts and find the perfect package for you.</p>
        <div class="h-finale-actions">
          <a class="btn btn-1" href="/packages"><span>Explore Packages</span>${icon('ArrowRight', 18)}</a>
          <a class="btn btn-ghost" href=${chatUrl()} target="_blank" rel="noreferrer">${icon('WhatsApp', 18)}<span>Chat on WhatsApp</span></a>
        </div>
      </div>
    </section>

    <div class="h-dock" data-dock>
      <div class="h-dock-price"><small>Next departure from</small><b>${money(priceOf(hero))}</b></div>
      <a class="btn btn-1 h-dock-cta" href="/packages"><span>Book</span>${icon('ArrowRight', 16)}</a>
    </div>

    <footer data-reveal class="h-footer">
      <div class="h-footer-top">
        <div class="h-footer-brand">
          <a href="/home">${logo()}</a>
          <p>A journey closer to Allah</p>
        </div>
        <div class="h-socials">
          <a href=${chatUrl()} target="_blank" rel="noreferrer" aria-label="Instagram">${icon('Instagram', 18)}</a>
          <a href=${chatUrl()} target="_blank" rel="noreferrer" aria-label="Facebook">${icon('Facebook', 18)}</a>
          <a href=${chatUrl()} target="_blank" rel="noreferrer" aria-label="YouTube">${icon('Youtube', 18)}</a>
        </div>
      </div>
      <nav class="h-footer-links" aria-label="Company">
        ${[['About', '/about'], ['Contact', '/contact'], ['Privacy', '/privacy'], ['Terms', '/terms']]
          .map(([label, href]) => html`<a href=${href}>${label}</a>`)}
      </nav>
      <p class="h-copyright">© ${new Date().getFullYear()} ${company.name}. All rights reserved.</p>
    </footer>
  </div>`
}
