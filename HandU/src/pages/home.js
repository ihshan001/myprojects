import { html, nothing } from 'lit-html'
import { benefits, faqs } from '../content.js'
import { bookingLeadTime, company, departureTime, groupTrips, money, monthLabel, nextSlot, packages, shortDate } from '../catalog.js'
import { accordions, badge, button, icon, iconButton, imagePath, logo, ornament, photo, tile } from '../ui.js'
import { chatUrl, go, phoneUrl, refresh } from '../state.js'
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
      ${button('Explore Packages', { block: true, size: 'lg', after: 'ArrowRight', onClick: () => go('/home') })}
    </div>
    ${ornament()}
  </section>`
}

const timerLabels = ['Days', 'Hours', 'Mins', 'Secs']
function timeParts(timestamp) {
  const seconds = Math.max(0, Math.floor((timestamp - Date.now()) / 1000))
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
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
function nextDeparture({ pkg, date }) {
  const departure = departureTime(date)
  return html`<section class="next-trip surface surface-2" aria-label="Next departure">
    <div class="departure-flag">${icon('Tag', 16, true)}Next ${pkg.type} Departure</div>
    <h2>${pkg.type} – ${monthLabel(date.slice(0, 7))}</h2>
    <div class="countdown" data-countdown=${departure} role="timer" aria-label="Time until departure">
      ${timeParts(departure).map((value, i) => html`<div><b .textContent=${value}></b><span>${timerLabels[i]}</span></div>`)}
    </div>
    <div class="next-heading">
      <div class="depart-meta">${icon('Plane', 18, true)}${pkg.id === 'madinah-first' ? 'Madinah' : 'Jeddah'}<i></i>${shortDate(date)}</div>
      <div class="depart-price">From <strong>${money(pkg.price)}</strong></div>
    </div>
    ${button('View Package', { block: true, href: detailUrl(pkg, date), after: 'ArrowRight' })}
  </section>`
}

// Experience panels from the reference: gold medallions over warm cards.
export function benefitList() {
  return html`<div class="benefits">${benefits.map(([glyph, title, text]) => html`<article class="benefit-card">
    <span class="medallion">${icon(glyph, 26)}</span>
    <div><h2>${title}</h2><p>${text}</p></div>
  </article>`)}</div>`
}
const shortcuts = [
  ['Umrah', 'Kaaba', '/packages?type=Umrah'],
  ['Hajj', 'Mosque', '/packages?type=Hajj'],
  ['Groups', 'Users', '/packages?type=Groups'],
  ['Customize', 'ClipboardPenLine', '/customize'],
]
// Same order and copy as the wide layout, so both landings read as one site.
export const trust = [
  ['ShieldCheck', 'Trusted & Secure', 'Documents handled with care'],
  ['BadgeDollarSign', 'Best Price Guarantee', 'Clear, per-traveller pricing'],
  ['Users', 'Experienced Team', 'Guides who know the rites'],
  ['Headset', 'Complete Support', 'One team, start to return'],
]
export const pillars = [
  ['ShieldCheck', 'Secure Booking', 'Your details stay private'],
  ['Compass', 'Best Price', 'No hidden charges'],
  ['CalendarDays', 'Flexible Options', 'Dates that fit'],
  ['Headset', 'Dedicated Support', 'A coordinator for you'],
]
const stats = [
  ['142', 'Groups guided'],
  ['9,800', 'Pilgrims served'],
  ['4.9', 'Guest rating'],
  ['7', 'Curated packages'],
]
const steps = [
  ['Search', 'Search packages', 'Choose your dates, traveller count and package options.'],
  ['ClipboardPenLine', 'Review & customize', 'Check details and add any special requests.'],
  ['CircleCheck', 'Confirm booking', 'Send your request and pick WhatsApp or the website.'],
  ['Plane', 'Prepare & travel', 'Receive full support and guidance throughout your journey.'],
]
const testimonialList = [
  ['Aisha K.', 'United Kingdom', 'Everything was well organized from start to finish. The team was very supportive and made our Umrah journey truly memorable.'],
  ['Mohammed R.', 'Saudi Arabia', 'Excellent service and great value. The hotels, transport and support were beyond our expectations. Highly recommended!'],
  ['Yusuf M.', 'Malaysia', 'A truly spiritual and hassle-free experience. May Allah reward the entire team for their dedication.'],
]

function journeySteps() {
  return html`<ol class="steps">${steps.map(([glyph, title, text], i) => html`<li>
    <span class="step-number">${icon(glyph, 19)}</span>
    <h3>${i + 1}. ${title}</h3><p>${text}</p>
  </li>`)}</ol>`
}
function packageStrip() {
  const journeys = packages.map(pkg => ({ pkg, slot: nextSlot(pkg) })).filter(item => item.slot)
  return html`<div class="promo-track" tabindex="0" aria-label="Featured journeys">
    ${journeys.map(({ pkg, slot }, i) => html`<a class="promo-card" href=${detailUrl(pkg, slot?.date)}>
      <div class="promo-photo">${photo(pkg.cover, pkg.name)}${i === 0 ? badge('Popular', 2) : nothing}<span>${pkg.type}</span></div>
      <div class="promo-body">
        <h3>${pkg.type} – ${slot ? monthLabel(slot.date.slice(0, 7)) : 'On request'}</h3>
        <div class="promo-meta"><span>${icon('CalendarDays', 15)}${slot ? shortDate(slot.date) : 'Dates on request'}</span><span>${icon('Clock', 15)}${pkg.days} days</span></div>
        <div class="promo-inc">${[['Plane', 'Flight'], ['Hotel', 'Hotel'], ['FileCheck2', 'Visa'], ['BusFront', 'Transport']].map(([glyph, label]) => html`<span>${icon(glyph, 16)}${label}</span>`)}</div>
        <div class="promo-foot"><span>From <strong>${money(pkg.price)}</strong></span>${icon('ArrowRight', 18)}</div>
      </div>
    </a>`)}
  </div>
  <div class="promo-more">${button('All Packages', { variant: 6, href: '/packages', after: 'ArrowRight' })}
    ${button('Group Departures', { variant: 6, href: '/departures', after: 'ArrowRight' })}</div>`
}
function galleryStrip() {
  const photos = ['kaaba-detail', 'madinah', 'courtyard', 'clock-tower', 'journey']
  const labels = ['The Kaaba at dusk', 'The Prophet’s Mosque', 'Madinah’s canopies', 'Makkah at twilight', 'Arriving with the group']
  return html`<a class="gallery-strip" href="/gallery" aria-label="Open the gallery">
    ${photos.map((name, i) => html`<figure>${photo(name, labels[i], true)}<figcaption>${labels[i]}</figcaption></figure>`)}
  </a>
  <p class="strip-caption">Every image is a view we plan for you — <a href="/gallery">open the gallery</a> for the full set.</p>`
}
function planCard() {
  const trip = groupTrips()[0]
  return html`<section class="plan-card" aria-label="Plan with our team">
    <h2>Not sure where to begin?</h2>
    <p>Tell us your month, your group and the cities you want to see. A coordinator will send a tailored itinerary${trip ? `, like our ${monthLabel(trip.date.slice(0, 7))} departures` : ''} with no obligation.</p>
    <div class="plan-actions">${button('Chat on WhatsApp', { href: chatUrl(), newTab: true, variant: 5, before: 'WhatsApp' })}
      ${button('Customize Trip', { variant: 4, href: '/customize', after: 'ArrowRight' })}</div>
    <div class="plan-contact"><a href=${phoneUrl}>${icon('PhoneCall', 17)}${company.phone}</a><a href=${`mailto:${company.email}`}>${icon('Mail', 17)}${company.email}</a></div>
  </section>`
}
function trustRow() {
  return html`<ul class="home-trust">${trust.map(([glyph, title, text]) => html`<li><span>${icon(glyph, 17)}</span><div><b>${title}</b><small>${text}</small></div></li>`)}</ul>`
}
function testimonialCards() {
  return html`<div class="home-quotes">${testimonialList.map(([name, place, quote]) => html`<figure>
    <div class="home-stars" aria-label="Five star rating">${'★★★★★'}</div>
    <blockquote>“${quote}”</blockquote>
    <figcaption><span class="home-avatar" aria-hidden="true">${name.slice(0, 1)}</span><b>${name}</b><small>${place}</small></figcaption>
  </figure>`)}</div>`
}

export function home() {
  const trip = groupTrips().find(t => t.pkg.type === 'Umrah')
  return html`<div class="screen-scroll home" data-reveal>
    <h1 class="sr-only">Nur Al-Haram Hajj &amp; Umrah journeys</h1>
    <header class="home-hero">
      <img src=${imagePath('makkah-hero')} alt="Pilgrims circling the Kaaba at the Grand Mosque in Makkah" fetchpriority="high" />
      <div class="hero-veil" aria-hidden="true"></div>
      <div class="home-tools">
        ${iconButton('Menu', 'Open navigation', { size: 26, onClick: () => go('/menu') })}
        <a href="/" class="home-brand">${logo('night')}</a>
        ${iconButton('PhoneCall', 'Call us', { size: 19, href: phoneUrl })}
      </div>
    </header>
    ${trip ? nextDeparture(trip) : html`<section class="next-trip surface surface-1"><h2>Plan Your Journey</h2>${button('View Packages', { href: '/packages', block: true })}</section>`}

    <nav aria-label="Trip shortcuts" class="quick-links">
      ${shortcuts.map(([title, glyph, link]) => html`<a href=${link}>${tile(glyph, 1, 26)}${title}</a>`)}
    </nav>

    <nav class="section-nav" aria-label="On this page">
      <a href="#top" aria-current="true">Home</a>
      <a href="#why">Why us</a>
      <a href="#journeys">Packages</a>
      <a href="#how">How it works</a>
      <a href="#faqs">FAQs</a>
      <a href="/contact">Contact</a>
    </nav>

    <div class="landing" id="top">
      <section class="landing-section" id="why">
        <div class="section-head reveal"><p class="eyebrow"><span></span>Why travel with us</p><h2>Why Travel With Us?</h2>
          <p>One team for your documents, transfers and hotel stays — so your days belong to your journey.</p></div>
        <div class="benefits">${benefits.slice(0, 4).map(([glyph, title, text]) => html`<article class="benefit-card">
          <span class="medallion">${icon(glyph, 22)}</span>
          <div><h2>${title}</h2><p>${text}</p></div>
        </article>`)}</div>
        <div class="home-guide reveal">
          <div class="home-arch">${photo('kaaba-detail', 'Pilgrims around the Kaaba')}</div>
          <blockquote class="home-quote-inline"><p>“And complete the Hajj and Umrah for Allah.”</p><cite>— Qur’an 2:196</cite></blockquote>
        </div>
        <ul class="home-benefit-more">${benefits.slice(4).map(([glyph, title, text]) => html`<li>${icon(glyph, 18)}<div><b>${title}</b><small>${text}</small></div></li>`)}</ul>
        <div class="benefit-actions reveal">${button('Read Our Story', { variant: 6, href: '/about', after: 'ArrowRight' })}
          ${button('Meet the Team', { variant: 6, href: '/contact', after: 'ArrowRight' })}</div>
      </section>

      <section class="landing-section intro" id="about">
        <p class="eyebrow reveal"><span></span>Assalamu alaikum</p>
        <h2 class="reveal">A quieter way to reach the <em>two holy cities.</em></h2>
        <p class="lede reveal">Every Nur Al-Haram journey pairs comfortable stays with unhurried time for worship. Flights, hotels, transfers and a guide you can call — planned as one.</p>
        <dl class="stats reveal">${stats.map(([value, label]) => html`<div><dt>${value}</dt><dd>${label}</dd></div>`)}</dl>
        ${trustRow()}
      </section>

      <section class="landing-section departures" id="journeys">
        <div class="section-head reveal"><p class="eyebrow"><span></span>Featured packages</p><h2>Umrah &amp; Hajj Packages</h2>
          <p>Choose a scheduled group, or ask us for a date that fits your family.</p></div>
        <div class="reveal">${packageStrip()}</div>
      </section>

      <section class="landing-section home-how" id="how">
        <div class="section-head reveal"><p class="eyebrow"><span></span>How it works</p><h2>Simple steps to your journey</h2>
          <p>Book your Hajj or Umrah package in just a few easy steps.</p></div>
        ${journeySteps()}
        <div class="reveal">${planCard()}</div>
      </section>

      <section class="landing-section" id="gallery">
        <div class="section-head reveal"><p class="eyebrow"><span></span>The journey</p><h2>Glimpses of the cities</h2></div>
        <div class="reveal">${galleryStrip()}</div>
      </section>

      <section class="landing-section home-testimonials">
        <div class="section-head reveal"><p class="eyebrow"><span></span>Testimonials</p><h2>What our pilgrims say</h2>
          <p>Trusted by thousands of pilgrims from around the world.</p></div>
        ${testimonialCards()}
      </section>

      <section class="landing-section faq-block" id="faqs">
        <div class="section-head reveal"><p class="eyebrow"><span></span>Good to know</p><h2>Frequently asked questions</h2></div>
        <div>${accordions(faqs.slice(0, 5), 'home-faq')}
          ${button('All FAQs', { variant: 6, href: '/faqs', after: 'ArrowRight', extra: 'mt-4' })}</div>
      </section>

      <section class="landing-section finale reveal">
        <h2>Begin your spiritual journey today</h2>
        <p>Discover our Umrah &amp; Hajj packages and take the first step towards a blessed journey.</p>
        <div class="finale-actions">
          ${button('Explore Packages', { after: 'ArrowRight', href: '/packages' })}
          ${button('Chat on WhatsApp', { variant: 4, href: chatUrl(), newTab: true, before: 'WhatsApp' })}
        </div>
        <nav class="finale-links" aria-label="Explore Nur Al-Haram">
          ${[['Why Us', '#why'], ['Journeys', '#journeys'], ['Gallery', '/gallery'], ['About Us', '/about'], ['FAQs', '/faqs'], ['Contact', '/contact'], ['Terms', '/terms'], ['Privacy', '/privacy']]
            .map(([label, url]) => html`<a href=${url}>${label}</a>`)}
        </nav>
        <div class="finale-brand">${logo('night')}</div>
        <p class="copyright">© ${new Date().getFullYear()} ${company.name} · Jeddah, Saudi Arabia · A journey closer to Allah</p>
      </section>
    </div>
  </div>`
}
