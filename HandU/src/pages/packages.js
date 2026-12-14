import { html, nothing } from 'lit-html'
import { repeat } from 'lit-html/directives/repeat.js'
import {
  packages, departures, groupTrips, nextSlot, dateLabel, monthLabel, shortDate, money, routeFor,
  priceOf, RATE } from '../catalog.js'
import { accordions, button, empty, icon, iconButton, list, photo, rows, segments, select } from '../ui.js'
import { actions, screenHeader } from '../layout.js'
import { back, dismiss, go, notify, path, query, refresh, showDialog, state, toggleSaved, updateUrl } from '../state.js'

const types = ['All', 'Umrah', 'Hajj', 'Groups']
const includes = [['Plane', 'Flight'], ['Hotel', 'Hotel'], ['FileCheck2', 'Visa'], ['BusFront', 'Transport']]
const priceBands = [['', 'Any price'], ['low', 'Under LKR 500,000'], ['mid', 'LKR 500,000 – 899,999'], ['high', 'LKR 900,000 – 2,299,999'], ['top', 'LKR 2,300,000 and up']]
const hotels = [['', 'Any hotel category'], ['3', '3 stars'], ['4', '4 stars'], ['5', '5 stars']]
const lengths = [['', 'Any duration'], ['short', 'Up to 12 days'], ['regular', '13 – 17 days'], ['long', '18 days or more']]
const sorts = [['', 'Recommended'], ['soon', 'Next departure'], ['low', 'Lowest price'], ['high', 'Highest price']]

export const detailUrl = (pkg, date) => `/package/${pkg.id}${date ? `?date=${date}` : ''}`
function favorite(pkg, overlay = false) {
  const saved = state.saved.includes(pkg.id)
  return iconButton('Heart', `${saved ? 'Unsave' : 'Save'} ${pkg.name}`, {
    variant: overlay ? 4 : 2, size: overlay ? 22 : 16, pressed: saved, onClick: () => toggleSaved(pkg),
  })
}
function includedIcons() {
  return html`<div class="included-icons">${includes.map(([glyph, name]) => html`
    <div><span>${icon(glyph, 21)}</span>${name}</div>`)}</div>`
}
const fromPrice = price => html`<span class="from-price">From <strong>${money(price * RATE)}</strong></span>`

/* The card reads in three bands, top to bottom: what it is (photograph, name,
   the holiday in one line), what is included (the four pills), and what it
   costs (the price set as the anchor, with the action beside it). Everything
   that used to be a row of bare facts is now a shape with a place. */
export function packageCard(pkg, slot = nextSlot(pkg), upcoming = false) {
  const href = detailUrl(pkg, slot?.date)
  return html`<article class="package-card surface surface-1">
    <a class="card-image" href=${href} tabindex="-1" aria-hidden="true">
      ${photo(pkg.cover, '', true)}
      <span class="card-nights">${pkg.days} days</span>
    </a>
    ${favorite(pkg)}
    <div class="card-body">
      <a class="card-head" href=${href}>
        ${upcoming ? html`<span class="upcoming">Next departure</span>` : nothing}
        <h2>${pkg.name}</h2>
        <p class="card-route">${slot ? shortDate(slot.date) : 'On request'}<i></i>${pkg.stars}★ hotels</p>
      </a>
      ${includedIcons()}
      <div class="card-foot">
        <span class="card-price">${fromPrice(pkg.price)}<small>per person</small></span>
        <a class="card-go" href=${href} aria-label=${`View ${pkg.name}`}>${icon('ArrowRight', 17)}</a>
      </div>
    </div>
  </article>`
}
function packageList(items) {
  return html`<div class="package-list">${repeat(items, item => `${item.pkg.id}/${item.date}`, (item, i) => packageCard(item.pkg, item, i === 0))}</div>`
}

const defaults = { type: 'All', q: '', month: '', price: '', stars: '', duration: '', sort: '' }
function filterValues() {
  const params = query()
  const filters = { ...defaults }
  for (const key of Object.keys(defaults)) filters[key] = params.get(key) || defaults[key]
  if (!types.includes(filters.type)) filters.type = 'All'
  return filters
}
function filterUrl(page, filters) {
  const params = new URLSearchParams(Object.entries(filters).filter(([key, value]) => value !== defaults[key]))
  return `/${page}${params.size ? `?${params}` : ''}`
}
function setFilters(changes) {
  updateUrl(filterUrl(path()[0], { ...filterValues(), ...changes }))
  refresh()
  if (path()[0] === 'packages') document.querySelector('.package-results').scrollTop = 0
}
function filterPackages({ q, type, month, stars, duration, price, sort }) {
  const terms = q.trim().toLowerCase().split(/\s+/)
  const grouped = type === 'Groups'
  const matches = []
  for (const pkg of packages) {
    if (!grouped && type !== 'All' && pkg.type !== type) continue
    if (stars && pkg.stars !== Number(stars)) continue
    if (duration && duration !== (pkg.days <= 12 ? 'short' : pkg.days <= 17 ? 'regular' : 'long')) continue
    if (price) {
      const lkr = priceOf(pkg)
      if (price !== (lkr < 500000 ? 'low' : lkr < 900000 ? 'mid' : lkr < 2300000 ? 'high' : 'top')) continue
    }
    const text = `${pkg.name} ${pkg.type} ${routeFor(pkg)} ${pkg.days} days ${pkg.stars} star`.toLowerCase()
    const slots = departures(pkg).filter(slot => {
      if (!slot.seats || !slot.date.startsWith(month)) return false
      if (!q.trim()) return true
      const searchable = `${text} ${dateLabel(slot.date).toLowerCase()}`
      return terms.every(term => searchable.includes(term))
    })
    // Group results show individual scheduled departures, not just one per package.
    for (const slot of slots.slice(0, grouped ? 3 : 1)) matches.push({ pkg, ...slot })
  }
  if (sort === 'low') matches.sort((a, b) => a.pkg.price - b.pkg.price)
  else if (sort === 'high') matches.sort((a, b) => b.pkg.price - a.pkg.price)
  else if (grouped || sort === 'soon') matches.sort((a, b) => a.date.localeCompare(b.date))
  return matches
}
const filterTabs = filters => segments('Package type', types, filters.type, type => setFilters({ type }))
export function searchPage() {
  const filters = filterValues()
  const months = [...new Set(packages.flatMap(p => departures(p).filter(s => s.seats).map(s => s.date.slice(0, 7))))].sort()
  const count = filterPackages(filters).length
  const filter = (name, label, options) => select(name, label, options, filters[name], {
    onChange: event => setFilters({ [name]: event.target.value }), required: false,
  })
  return html`${screenHeader('Search Packages')}
    <form class="screen-form" @submit=${e => { e.preventDefault(); go(filterUrl('packages', filters), true) }}>
      <div class="screen-scroll inset-screen form-stack search-options">
        <label class="search-field">${icon('Search')}<input type="search" aria-label="Search packages" id="search"
          placeholder="Search Umrah or Hajj packages…" .value=${filters.q} @input=${e => setFilters({ q: e.target.value })} /></label>
        ${filterTabs(filters)}
        <h2>Filters</h2>
        ${filter('month', 'Departure month', [['', 'Any month'], ...months.map(m => [m, monthLabel(m)])])}
        ${filter('duration', 'Duration', lengths)}
        ${filter('price', 'Price range', priceBands)}
        ${filter('stars', 'Hotel category', hotels)}
        ${filter('sort', 'Sort by', sorts)}
      </div>
      ${actions(html`<div class="filter-actions">
        ${button('Clear Filters', { variant: 6, onClick: () => setFilters(defaults) })}
        ${button(`Show Results (${count})`, { type: 'submit' })}
      </div>`)}
    </form>`
}
export function catalogPage() {
  const filters = filterValues()
  const active = [filters.q, filters.month, filters.stars, filters.price, filters.duration, filters.sort].filter(Boolean).length
  const results = filterPackages(filters)
  const subtitle = filters.type === 'Groups' ? 'Choose a scheduled departure and travel with a guided group.' : 'Choose from our carefully designed packages for a blessed journey.'
  return html`${screenHeader('Our Hajj & Umrah Packages', subtitle, {
    extra: 'catalog-head', right: iconButton('Search', 'Search & filters', { href: filterUrl('search', filters), count: active }),
  })}
    <div class="catalog-tools">${filterTabs(filters)}</div>
    <div class="screen-scroll package-results inset-screen">
      <span class="sr-only" role="status">${results.length} packages</span>
      ${active ? html`<div class="flex items-center justify-between gap-2 mb-2">
        <small>${results.length} results</small>${button('Clear filters', { variant: 6, size: 'sm', onClick: () => setFilters(defaults) })}
      </div>` : nothing}
      ${results.length ? packageList(results) : empty('Search', 'No matching packages', 'Try a different date, price or search term.', button('Clear filters', { onClick: () => setFilters(defaults) }))}
      ${filters.type === 'Groups' ? button('All Group Departures', { href: '/departures', variant: 3, block: true, extra: 'mt-4' }) : nothing}
      <p class="caption mt-4">Prices are per adult. Hajj dates are subject to official announcements.</p>
    </div>`
}
export function savedPage() {
  const items = packages.filter(p => state.saved.includes(p.id)).map(pkg => ({ pkg, ...nextSlot(pkg) }))
  return html`${screenHeader('Saved Packages', 'Your shortlist on this device.')}
    <div class="screen-scroll inset-screen">
      ${items.length ? packageList(items) : empty('Heart', 'No saved packages yet', 'Tap the heart on a package to save it for later.', button('View Packages', { href: '/packages' }))}
    </div>`
}
/* Group departures, framed as what they are: a shared coach, a shared hotel
   block and one guide for the party. The page leads with why travelling this way
   is the sensible choice, then lists the departures with the two numbers a
   pilgrim actually weighs — how big the group is, and how many places are left. */
const groupBenefits = [
  ['BusFront', 'One coach, airport to hotel', 'No haggling for taxis in Jeddah. The whole party moves together.'],
  ['Users', 'A guide for the whole party', 'Your guide stays with the group through every rite, in your language.'],
  ['Wallet', 'Shared cost, lower price', 'Shared transport and rooms are what keep the package affordable.'],
]

export function departuresPage() {
  const type = query().get('type') || 'All'
  const trips = groupTrips().filter(trip => type === 'All' || trip.pkg.type === type)
  const soonest = trips[0]
  return html`${screenHeader('Group Departures', 'Travel with a group, the way most pilgrims do.')}
    <div class="catalog-tools">${segments('Group type', ['All', 'Umrah', 'Hajj'], type, value => go(value === 'All' ? '/departures' : `/departures?type=${value}`, true))}</div>
    <div class="screen-scroll inset-screen departures">
      ${soonest ? html`<section class="group-lead surface surface-1" data-reveal>
        <span class="group-lead-tag">${icon('Users', 13)} Next group</span>
        <h2>${soonest.pkg.name}</h2>
        <p class="group-lead-when">${shortDate(soonest.date)} – ${shortDate(soonest.returns)} · ${soonest.pkg.days} days</p>
        <div class="group-lead-facts">
          <div><b>${soonest.group}</b><small>travellers</small></div>
          <div><b>${soonest.seats}</b><small>places left</small></div>
          <div><b>${soonest.pkg.stars}★</b><small>hotels</small></div>
        </div>
        ${button('Join this group', { href: detailUrl(soonest.pkg, soonest.date), block: true, extra: 'group-lead-cta' })}
      </section>` : nothing}

      <h2 class="group-head">Why groups</h2>
      <ul class="group-why">
        ${groupBenefits.map(([glyph, title, detail]) => html`<li data-reveal>
          <span class="group-why-icon">${icon(glyph, 17)}</span>
          <div><b>${title}</b><small>${detail}</small></div>
        </li>`)}
      </ul>

      <h2 class="group-head">All departures</h2>
      <div class="departures">
        ${trips.map(({ pkg, date, returns, seats, group }) => html`<article class="departure-row surface surface-1">
          ${photo(pkg.cover, '', true)}
          <div class="departure-text">
            <h3>${pkg.name}</h3>
            <p class="departure-when">${shortDate(date)} – ${shortDate(returns)}</p>
            <p class="departure-group">${icon('Users', 12)}${group} travelling · ${seats} places left</p>
            ${fromPrice(pkg.price)}
          </div>
          ${button('View', { size: 'sm', href: detailUrl(pkg, date) })}
        </article>`)}
      </div>
      ${button('Ask about a private group', { variant: 3, href: '/customize', block: true, extra: 'mt-5' })}
    </div>`
}

function itinerary(pkg) {
  const first = pkg.id === 'madinah-first' ? 'Madinah' : 'Makkah'
  const end = pkg.days
  if (pkg.type === 'Hajj') return [
    ['Arrival & preparation', 'Meet your coordinator at Jeddah airport. Settle into your Makkah hotel, attend a preparation session and perform the initial rites with your group.'],
    ['8–13 Dhul Hijjah · Days of Hajj', 'With your guide, travel to Mina, Arafat and Muzdalifah. Complete the rites at Jamarat and return to Makkah for Tawaf and Sa’i. Exact arrangements follow official guidance.'],
    ['After Hajj · Madinah', 'Rest in Makkah before continuing to Madinah. Spend time in the Prophet’s Mosque and visit Quba and Mount Uhud with your guide.'],
    [`Day ${end} · Return`, 'Check out and take your arranged airport transfer for the flight home.'],
  ]
  const split = first === 'Makkah' ? Math.ceil(end * 0.57) : 5
  return [
    [`Day 1 · Arrival in ${first}`, `Your coordinator will welcome you at the airport. A group transfer takes you to your hotel in ${first} for check-in and orientation.`],
    [`Days 2–${split - 1} · ${first}`, first === 'Makkah' ? 'Perform Umrah with your guide, visit local historic sites and spend time in prayer at Masjid al-Haram.' : 'Visit the Prophet’s Mosque, Quba Mosque and Mount Uhud with your guide, with time for personal worship.'],
    [`Days ${split}–${end - 1} · ${first === 'Makkah' ? 'Madinah' : 'Makkah'}`, first === 'Makkah' ? 'Travel to Madinah. Visit the Prophet’s Mosque, Quba Mosque and Mount Uhud and enjoy time for quiet reflection.' : 'Prepare for Ihram at the Miqat, then continue to Makkah for guided Umrah. Enjoy time for prayer at the Haram.'],
    [`Day ${end} · Return`, 'Check out and travel to the airport with your group.'],
  ]
}
function tabContent(pkg) {
  switch (state.packageTab) {
    case 'Itinerary': return accordions(itinerary(pkg), 'itinerary', true)
    case 'Hotels': return html`<div class="hotel-info">${photo('hotel', 'Illustrative twin hotel room', true)}
      <div><h2>${pkg.stars}-star accommodation</h2><p>Stay in Makkah near Masjid al-Haram and in Madinah near the Prophet’s Mosque. Select a room preference when you book. Hotel names, walking distances and availability are confirmed with your quote.</p>
      <small>Room shown for illustration.</small></div></div>`
    case 'Inclusions': return html`<div class="grid gap-5">
      <div><h2>Included</h2>${list(['Return flights from the agreed airport', `${pkg.stars}-star hotel accommodation`, 'Visa and permit assistance', 'Local group transfers', 'Guided visits and trip support'])}</div>
      <div><h2>Not included</h2><p>Personal spending, travel insurance, extra baggage, government fees and meals not listed on your final quote.</p></div></div>`
    default: return html`<h2 class="sr-only">About this journey</h2><p>${pkg.description}</p>
      <p>This departure travels as a group of about ${groupFor(pkg, departures(pkg).find(s => s.date === query().get('date')) || nextSlot(pkg))}, with one guide throughout.</p>
      ${pkg.type === 'Hajj' ? html`<p>Dates are provisional, subject to official announcements and permit approval.</p>` : nothing}`
  }
}
/* These journeys travel as groups: one coach, one hotel block, one guide. The
   size of the party is stated plainly on the package, because it is the number a
   pilgrim weighs — a smaller group is more personal, a larger one is cheaper —
   and because nobody should discover it after paying. */
function groupFor(pkg, slot) {
  const sizes = { 'classic-umrah': 42, 'family-umrah': 30, 'madinah-first': 36,
    'signature-umrah': 18, 'essential-hajj': 50, 'family-hajj': 28, 'premium-hajj': 22 }
  return sizes[pkg.id] || 40
}
function groupNote(pkg, slot) {
  if (!slot) return nothing
  return html`<div class="group-note">
    ${icon('Users', 17)}
    <div>
      <b>Travelling as a group of about ${groupFor(pkg, slot)}</b>
      <span>One coach from the airport, shared hotel rooms and a guide who stays with the party. Travelling together is what keeps the price down and the rites simple.</span>
    </div>
  </div>`
}

export function detailPage(pkg) {
  const slot = departures(pkg).find(s => s.date === query().get('date') && s.seats) || nextSlot(pkg)
  const book = slot ? `/book/${pkg.id}/dates?date=${slot.date}` : '/customize'
  const label = (glyph, text) => html`${icon(glyph, 16)}${text}`
  return html`<div class="screen-scroll package-detail">
    <div class="detail-photo">
      ${photo(pkg.cover, pkg.name)}
      <div class="photo-tools">
        ${iconButton('ArrowLeft', 'Back', { variant: 4, onClick: () => back('/packages') })}
        ${iconButton('Share2', 'Share package', { variant: 4, onClick: () => showDialog('share', { pkg }) })}
        ${favorite(pkg, true)}
      </div>
    </div>
    <article class="detail-panel">
      <div class="detail-title">
        <div><h1>${pkg.name}</h1><p>${icon('CalendarDays', 13)}${pkg.days} day journey · ${pkg.stars}★ hotels</p></div>
        <div class="detail-price">From<strong>${money(priceOf(pkg))}</strong><small>per person</small></div>
      </div>
      ${includedIcons()}
      <div class="trip-rows surface surface-1">
        ${rows([[label('CalendarDays', 'Departure'), slot ? shortDate(slot.date) : 'On request'],
          [label('MapPin', 'Destination'), routeFor(pkg)],
          [label('Users', 'Group'), slot ? `${groupFor(pkg, slot)} travelling · ${slot.seats} left` : 'On request']])}
      </div>
      ${groupNote(pkg, slot)}
      ${segments('Package details', ['Overview', 'Itinerary', 'Hotels', 'Inclusions'], state.packageTab, tab => { state.packageTab = tab; refresh() }, 2)}
      <div class="tab-content">${tabContent(pkg)}</div>
    </article>
  </div>
  ${actions(button(slot ? 'Book Now' : 'Request Dates', { href: book, block: true }))}`
}
export function shareDialog() {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(location.href)
      dismiss(); notify('Package link copied')
    } catch {
      const input = document.getElementById('share-link')
      input.select()
      if (document.execCommand('copy')) { dismiss(); notify('Package link copied') }
    }
  }
  return html`<div class="dialog-panel">
    <div class="dialog-head"><h2>Share package</h2>${iconButton('X', 'Close', { onClick: dismiss })}</div>
    <p class="mb-4">${state.dialog.pkg.name}</p>
    <input class="control" aria-label="Package link" readonly id="share-link" .value=${location.href} @click=${e => e.target.select()} />
    <div class="mt-5 flex gap-3 flex-wrap">${button('Copy Link', { before: 'Copy', onClick: copy })}
      ${button('WhatsApp', { variant: 5, before: 'WhatsApp', href: `https://wa.me/?text=${encodeURIComponent(`${state.dialog.pkg.name} — ${location.href}`)}`, newTab: true })}
    </div>
  </div>`
}
