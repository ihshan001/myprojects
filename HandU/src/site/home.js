import { html, nothing } from 'lit-html'
import { faqs } from '../content.js'
import { bookingLeadTime, company, dateLabel, departureTime, groupTrips, money, monthLabel, nextSlot, packages, priceOf, shortDate } from '../catalog.js'
import { detailUrl } from './catalog.js'
import { accordions, badge, button, icon, imagePath, logo, photo, tile } from '../ui.js'
import { chatUrl, go, phoneUrl, refresh } from '../state.js'
import { siteFooter, siteHeader } from './shell.js'

const timerLabels = ['Days', 'Hours', 'Mins', 'Secs']
function timeParts(timestamp) {
  const seconds = Math.max(0, Math.floor((timestamp - Date.now()) / 1000))
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map(unit => String(unit).padStart(2, '0'))
}
const trust = [
  ['ShieldCheck', 'Trusted & Secure', 'Documents handled with care'],
  ['BadgeDollarSign', 'Best Price Guarantee', 'Clear, per-traveller pricing'],
  ['Users', 'Experienced Team', 'Guides who know the rites'],
  ['Headset', 'Complete Support', 'One team, from start to return'],
]
const pillars = [
  ['ShieldCheck', 'Secure Booking', 'Your details stay private'],
  ['Compass', 'Best Price Guarantee', 'No hidden charges'],
  ['CalendarDays', 'Flexible Options', 'Dates and rooms that fit'],
  ['Headset', 'Dedicated Support', 'A coordinator for your group'],
]
const guidance = [
  ['Users', 'Experienced Team', 'Years of experience in Hajj & Umrah services.'],
  ['BadgeDollarSign', 'Best Price Guarantee', 'Competitive prices with no hidden charges.'],
  ['BadgeCheck', 'Trusted by Thousands', 'Pilgrims from around the world.'],
  ['HandHeart', 'Complete Support', 'From booking to return.'],
]
const steps = [
  ['Search', 'Search Packages', 'Choose your preferred dates, traveller count and package options.'],
  ['ClipboardPenLine', 'Review & Customize', 'Check package details and add any special requests.'],
  ['CircleCheck', 'Confirm Booking', 'Send your request and pick WhatsApp or the website to confirm.'],
  ['Plane', 'Prepare & Travel', 'Receive full support and guidance throughout your journey.'],
]
const testimonials = [
  ['Aisha K.', 'United Kingdom', 'Everything was well organized from start to finish. The team was very supportive and made our Umrah journey truly memorable.'],
  ['Mohammed R.', 'Saudi Arabia', 'Excellent service and great value. The hotels, transport and support were beyond our expectations. Highly recommended!'],
  ['Yusuf M.', 'Malaysia', 'A truly spiritual and hassle-free experience. May Allah reward the entire team for their dedication.'],
  ['Fatima S.', 'Sri Lanka', 'Our guide explained every rite patiently. Travelling with my parents felt calm and looked after.'],
  ['Ibrahim A.', 'Nigeria', 'Clear pricing from the first message. The Madinah hotel was a short walk from the mosque.'],
  ['Zainab H.', 'United Kingdom', 'The coordinator answered on WhatsApp at every step. We would travel with them again.'],
]

function countdownCard(trip) {
  if (!trip) return nothing
  const departure = departureTime(trip.date)
  return html`<div class="d-next">
    <div class="d-next-title"><span class="d-pill">${icon('Tag', 15, true)}Next ${trip.pkg.type} Departure</span>
      <strong>${trip.pkg.type} – ${monthLabel(trip.date.slice(0, 7))}</strong>
      <p>${trip.pkg.name} · departs from ${trip.pkg.id === 'madinah-first' ? 'Madinah' : 'Jeddah'} on ${dateLabel(trip.date)}</p>
    </div>
    <div class="d-count" data-countdown=${departure} role="timer" aria-label="Time until departure">
      ${timeParts(departure).map((value, i) => html`<div><b .textContent=${value}></b><span>${timerLabels[i]}</span></div>`)}
    </div>
    <div class="d-next-side">
      <span>From</span><strong>${money(priceOf(trip.pkg))}</strong><small>per person</small>
      ${button('View Package', { href: detailUrl(trip.pkg, trip.date), after: 'ArrowRight' })}
    </div>
  </div>`
}

function searchPanel() {
  const trips = groupTrips()
  const firstDate = trips[0]?.date || ''
  const months = [...new Set(packages.flatMap(pkg => nextSlot(pkg) ? [nextSlot(pkg).date.slice(0, 7)] : []))].sort()
  return html`<form class="d-search surface surface-2" data-type="Umrah" @submit=${event => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const params = new URLSearchParams()
    // The tab buttons set the journey type; only a clicked button submits, so the
    // active tab is kept on the form itself.
    const type = form.dataset.type || 'Umrah'
    if (type !== 'Umrah') params.set('type', type)
    if (data.get('tier')) params.set('tier', data.get('tier'))
    go(`/packages${params.size ? `?${params}` : ''}`)
  }}>
    <div class="d-search-tabs" role="tablist" aria-label="Journey type">
      ${[['Umrah', 'Umrah'], ['Hajj', 'Hajj'], ['Groups', 'Group Journeys']].map(([value, label], i) => html`<button type="button" role="tab"
        name="type" value=${value} aria-selected=${i === 0 ? 'true' : 'false'} class=${i === 0 ? 'is-on' : ''} @click=${event => {
          const button = event.currentTarget
          button.form.dataset.type = value
          button.parentElement.querySelectorAll('button').forEach(b => {
            b.classList.toggle('is-on', b === button)
            b.setAttribute('aria-selected', b === button ? 'true' : 'false')
          })
        }}>${label}</button>`)}
    </div>
    <div class="d-search-row">
      <label>Departure Date<span class="d-input">${icon('CalendarDays', 18)}<input type="date" name="date" value=${firstDate} /></span></label>
      <label>Travellers<span class="d-input">${icon('Users', 18)}<select name="travelers"><option>1 Adult</option><option selected>2 Adults</option><option>Family (2+2)</option><option>Group</option></select></span></label>
      <label>Package Type<span class="d-input">${icon('Hotel', 18)}<select name="tier"><option>Standard</option><option>Deluxe</option><option>Premium</option></select></span></label>
      ${button('Search Packages', { type: 'submit', after: 'ArrowRight', extra: 'd-search-btn' })}
    </div>
    <a class="d-plan" href="/customize">${icon('ClipboardPenLine', 17)}Plan Your Spiritual Journey${icon('ArrowRight', 15)}</a>
  </form>`
}

function featured() {
  const items = packages.slice(0, 3)
  return html`<section class="d-section" id="packages">
    <div class="d-section-head"><div><p class="d-eyebrow"><span></span>Featured Packages</p>
      <h2>Umrah &amp; Hajj Packages</h2><p>Choose from our carefully designed packages for a blessed journey.</p></div>
      ${button('View All Packages', { variant: 6, href: '/packages', after: 'ArrowRight' })}</div>
    <div class="d-cards">${items.map((pkg, i) => {
      const slot = nextSlot(pkg)
      const date = slot ? dateLabel(slot.date) : 'Dates on request'
      return html`<article class="d-pkg-card">
        <div class="d-pkg-photo">${photo(pkg.cover, pkg.name)}${i === 0 ? badge('Popular', 2) : nothing}</div>
        <div class="d-pkg-body">
          <h3>${pkg.type} – ${slot ? monthLabel(slot.date.slice(0, 7)) : 'On request'}</h3>
          <div class="d-pkg-meta"><span>${icon('CalendarDays', 16)}${date}</span><span>${icon('Clock', 16)}${pkg.days} Days</span></div>
          <div class="d-pkg-inc">${[['Plane', 'Flight'], ['Hotel', 'Hotel'], ['FileCheck2', 'Visa'], ['BusFront', 'Transport']].map(([glyph, label]) => html`<span>${icon(glyph, 18)}${label}</span>`)}</div>
          <div class="d-pkg-foot"><span>From <strong>${money(priceOf(pkg))}</strong></span>
            ${button('View Package', { href: detailUrl(pkg, slot?.date), extra: 'd-pkg-btn' })}</div>
        </div>
      </article>`})}</div>
  </section>`
}

function guidanceSection() {
  return html`<section class="d-section d-guidance" id="why">
    <div class="d-guide-grid">
      <div class="d-guide-copy">
        <p class="d-eyebrow"><span></span>Why Travel With Us</p>
        <h2>A Meaningful Journey<br />With Trusted Guidance</h2>
        <p>We are dedicated to making your Hajj and Umrah journey meaningful, comfortable and worry-free. With years of experience, we have helped thousands of pilgrims fulfil their spiritual dreams.</p>
        <div class="d-guide-list">${guidance.map(([glyph, title, text]) => html`<div><span class="d-medallion">${icon(glyph, 21)}</span><b>${title}</b><small>${text}</small></div>`)}</div>
        ${button('Learn More About Us', { href: '/about', after: 'ArrowRight' })}
      </div>
      <div class="d-guide-art">
        <div class="d-arch">${photo('kaaba-detail', 'Pilgrims around the Kaaba')}</div>
        <blockquote><p>“And complete the Hajj and Umrah for Allah.”</p><cite>— Qur’an 2:196</cite></blockquote>
      </div>
    </div>
  </section>`
}

function howSection() {
  return html`<section class="d-how">
    <div class="d-how-inner">
      <p class="d-eyebrow is-dark"><span></span>How It Works</p>
      <h2>Simple Steps to Your Journey</h2>
      <p class="d-how-lede">Book your Hajj or Umrah package in just a few easy steps.</p>
      <ol class="d-steps">${steps.map(([glyph, title, text], i) => html`<li><span class="d-step">${icon(glyph, 22)}</span>
        <b>${i + 1}. ${title}</b><p>${text}</p></li>`)}</ol>
    </div>
  </section>`
}

// The three visible cards rotate; the arrows step through the whole list.
let quoteIndex = 0
function testimonialSection() {
  const shown = [0, 1, 2].map(offset => testimonials[(quoteIndex + offset) % testimonials.length])
  const step = by => { quoteIndex = (quoteIndex + by + testimonials.length) % testimonials.length; refresh() }
  return html`<section class="d-section d-testimonials">
    <div class="d-section-head"><div><p class="d-eyebrow"><span></span>Testimonials</p>
      <h2>What Our Pilgrims Say</h2><p>Trusted by thousands of pilgrims from around the world.</p></div>
      <div class="d-arrows">
        <button type="button" aria-label="Previous testimonials" @click=${() => step(-1)}>${icon('ArrowLeft', 18)}</button>
        <button type="button" aria-label="Next testimonials" @click=${() => step(1)}>${icon('ArrowRight', 18)}</button>
      </div></div>
    <div class="d-quotes">${shown.map(([name, place, quote]) => html`<figure>
      <div class="d-stars" aria-label="Five star rating">${'★★★★★'}</div>
      <blockquote>“${quote}”</blockquote>
      <figcaption><span class="d-avatar" aria-hidden="true">${name.slice(0, 1)}</span><b>${name}</b><small>${place}</small></figcaption>
    </figure>`)}</div>
  </section>`
}

function ctaSection() {
  return html`<section class="d-cta">
    <div class="d-cta-inner">
      <div><h2>Begin Your Spiritual Journey Today</h2>
        <p>Discover our Umrah &amp; Hajj packages and take the first step towards a blessed journey.</p>
        ${button('Explore Packages', { href: '/packages', after: 'ArrowRight' })}
        <a class="d-cta-chat" href=${chatUrl()} target="_blank" rel="noreferrer">${icon('WhatsApp', 17)}Chat on WhatsApp</a></div>
      <div class="d-cta-art">${photo('madinah-sunset', 'The Prophet’s Mosque at sunset')}</div>
    </div>
  </section>`
}

function faqSection() {
  return html`<section class="d-section d-faqs">
    <div class="d-section-head"><div><p class="d-eyebrow"><span></span>Good to Know</p><h2>Frequently Asked Questions</h2></div>
      ${button('All FAQs', { variant: 6, href: '/faqs', after: 'ArrowRight' })}</div>
    <div class="d-faq-grid">
      ${accordions(faqs.slice(0, 3), 'desk-faq-a')}
      ${accordions(faqs.slice(3, 6), 'desk-faq-b')}
    </div>
  </section>`
}

export function siteHome({ splashMode = false } = {}) {
  const trip = groupTrips().find(t => t.pkg.type === 'Umrah') || groupTrips()[0]
  return html`<div class="d-landing" id="top">
    ${siteHeader('/home')}
    <section class="d-hero">
      <img src=${imagePath('makkah-hero')} alt="Pilgrims circling the Kaaba at the Grand Mosque in Makkah" fetchpriority="high" />
      <div class="d-hero-veil" aria-hidden="true"></div>
      <div class="d-hero-copy">
        <p class="d-eyebrow is-dark"><span></span>A Holy Journey, A Higher Purpose</p>
        <h1>Your Journey.<br /><em>Our Responsibility.</em></h1>
        <p class="d-hero-lede">Trusted Hajj &amp; Umrah services for a spiritual journey of a lifetime.</p>
        <ul class="d-trust">${trust.map(([glyph, title, text]) => html`<li><span>${icon(glyph, 18)}</span><b>${title}</b><small>${text}</small></li>`)}</ul>
      </div>
      ${splashMode ? html`<div class="d-hero-center"><a class="d-enter" href="/home" aria-label="Open the site">${logo('night')}
        <span>${button('Enter Site', { after: 'ArrowRight', size: 'lg', href: '/home' })}</span></a></div>` : nothing}
    </section>
    <div class="d-search-wrap">${searchPanel()}</div>
    <ul class="d-pillars">${pillars.map(([glyph, title, text]) => html`<li>${icon(glyph, 20)}<div><b>${title}</b><small>${text}</small></div></li>`)}</ul>
    ${countdownCard(trip)}
    ${featured()}
    ${guidanceSection()}
    ${howSection()}
    ${testimonialSection()}
    ${faqSection()}
    ${ctaSection()}
    ${siteFooter()}
  </div>`
}
