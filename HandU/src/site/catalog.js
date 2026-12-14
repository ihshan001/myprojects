import { html, nothing } from 'lit-html'
import { departures, groupTrips, money, monthLabel, nextSlot, packages, priceOf, routeFor, shortDate, dateLabel } from '../catalog.js'
import { button, empty, icon, iconButton, photo, segments } from '../ui.js'
import { go, path, query, refresh, showDialog, state, toggleSaved, updateUrl } from '../state.js'
import { siteHeader, siteFooter } from './shell.js'

// The one package URL used by every card, row and booking link.
export const detailUrl = (pkg, date) => `/package/${pkg.id}${date ? `?date=${date}` : ''}`

const types = ['All', 'Umrah', 'Hajj', 'Groups']
const includes = [['Plane', 'Flight'], ['Hotel', 'Hotel'], ['FileCheck2', 'Visa'], ['BusFront', 'Transport']]
const priceBands = [['', 'Any price'], ['low', 'Under LKR 500,000'], ['mid', 'LKR 500,000 – 899,999'], ['high', 'LKR 900,000 – 2,299,999'], ['top', 'LKR 2,300,000 and up']]
const hotels = [['', 'Any hotel category'], ['3', '3 stars'], ['4', '4 stars'], ['5', '5 stars']]
const lengths = [['', 'Any duration'], ['short', 'Up to 12 days'], ['regular', '13 – 17 days'], ['long', '18 days or more']]
const sorts = [['', 'Recommended'], ['soon', 'Next departure'], ['low', 'Lowest price'], ['high', 'Highest price']]
const defaults = { type: 'All', q: '', month: '', price: '', stars: '', duration: '', sort: '' }

function values() {
  const params = query()
  const filters = { ...defaults }
  for (const key of Object.keys(defaults)) filters[key] = params.get(key) || defaults[key]
  if (!types.includes(filters.type)) filters.type = 'All'
  return filters
}
const url = (page, filters) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([key, value]) => value !== defaults[key]))
  return `/${page}${params.size ? `?${params}` : ''}`
}
function set(changes) {
  updateUrl(url(path()[0] === 'search' ? 'search' : 'packages', { ...values(), ...changes }))
  refresh()
}
function results({ q, type, month, stars, duration, price, sort }) {
  const grouped = type === 'Groups'
  const matches = []
  for (const pkg of packages) {
    if (!grouped && type !== 'All' && pkg.type !== type) continue
    if (stars && pkg.stars !== Number(stars)) continue
    if (duration && duration !== (pkg.days <= 12 ? 'short' : pkg.days <= 17 ? 'regular' : 'long')) continue
    if (price && price !== (pkg.price < 5500 ? 'low' : pkg.price < 10000 ? 'mid' : pkg.price < 25000 ? 'high' : 'top')) continue
    const text = `${pkg.name} ${pkg.type} ${routeFor(pkg)} ${pkg.days} days ${pkg.stars} star`.toLowerCase()
    const slots = departures(pkg).filter(slot => slot.seats && (!month || slot.date.startsWith(month)))
    for (const slot of slots.slice(0, grouped ? 3 : 1)) {
      if (q.trim() && !`${text} ${dateLabel(slot.date).toLowerCase()}`.includes(q.trim().toLowerCase())) continue
      matches.push({ pkg, ...slot })
    }
  }
  if (sort === 'low') matches.sort((a, b) => a.pkg.price - b.pkg.price)
  else if (sort === 'high') matches.sort((a, b) => b.pkg.price - a.pkg.price)
  else if (grouped || sort === 'soon') matches.sort((a, b) => a.date.localeCompare(b.date))
  return matches
}

export function siteCard({ pkg, date }, lead = false) {
  const saved = state.saved.includes(pkg.id)
  return html`<article class="d-pkg-card">
    <div class="d-pkg-photo">${photo(pkg.cover, pkg.name)}
      ${lead ? html`<span class="badge badge-2">Next departure</span>` : nothing}
      <button type="button" class="d-heart" aria-pressed=${saved ? 'true' : 'false'} aria-label=${`${saved ? 'Unsave' : 'Save'} ${pkg.name}`}
        @click=${() => toggleSaved(pkg)}>${icon('Heart', 18, saved)}</button>
    </div>
    <div class="d-pkg-body">
      <h3>${pkg.name}</h3>
      <div class="d-pkg-meta"><span>${icon('CalendarDays', 16)}${date ? shortDate(date) : 'On request'}</span><span>${icon('Clock', 16)}${pkg.days} Days</span></div>
      <p class="d-pkg-desc">${pkg.description}</p>
      <div class="d-pkg-inc">${includes.map(([glyph, label]) => html`<span>${icon(glyph, 18)}${label}</span>`)}</div>
      <div class="d-pkg-foot"><span>From <strong>${money(priceOf(pkg))}</strong></span>
        ${button('View Package', { href: detailUrl(pkg, date), extra: 'd-pkg-btn' })}</div>
    </div>
  </article>`
}

function filterPanel(filters, base = 'packages') {
  const months = [...new Set(packages.flatMap(p => departures(p).filter(s => s.seats).map(s => s.date.slice(0, 7))))].sort()
  const field = (name, label, options) => html`<label class="d-filter-field">${label}
    <span class="d-input"><select @change=${e => set({ [name]: e.target.value })}>${options.map(([value, text]) => html`<option value=${value} ?selected=${value === filters[name]}>${text}</option>`)}</select></span></label>`
  return html`<aside class="d-filters">
    <div class="d-filter-head"><h2>Filter Journey</h2>${button('Reset', { variant: 6, size: 'sm', onClick: () => set(defaults) })}</div>
    <label class="d-search-line">${icon('Search', 18)}<input type="search" placeholder="Search packages…" aria-label="Search packages" .value=${filters.q}
      @input=${e => set({ q: e.target.value })} /></label>
    ${field('month', 'Departure month', [['', 'Any month'], ...months.map(m => [m, monthLabel(m)])])}
    ${field('duration', 'Duration', lengths)}
    ${field('price', 'Price range', priceBands)}
    ${field('stars', 'Hotel category', hotels)}
    ${field('sort', 'Sort by', sorts)}
    ${button('Plan a custom trip', { variant: 3, href: '/customize', block: true, after: 'ArrowRight', extra: 'mt-2' })}
  </aside>`
}

export function sitePackages() {
  const filters = values()
  const items = results(filters)
  return html`<div class="d-page">
    ${siteHeader(`/packages?type=${values().type === 'All' ? '' : values().type}`)}
    <div class="d-listing">
      <div class="d-listing-head">
        <div><p class="d-eyebrow"><span></span>Our Journeys</p><h1>Hajj &amp; Umrah Packages</h1>
          <p>Carefully designed journeys for a blessed visit to the two holy cities.</p></div>
        <a class="d-listing-link" href="/customize">${icon('ClipboardPenLine', 17)}Customize your trip</a>
      </div>
      ${segments('Package type', types, filters.type === 'All' ? 'All' : filters.type, type => set({ type }))}
    </div>
    <div class="d-listing-body">
      ${filterPanel(filters)}
      <div class="d-listing-main">
        <div class="d-result-bar"><span aria-live="polite">${items.length} ${items.length === 1 ? 'journey' : 'journeys'} available</span>
          <span class="d-result-note">Prices are per adult${filters.type === 'Groups' ? ' · scheduled group departures' : ''}</span></div>
        ${items.length ? html`<div class="d-cards d-cards-2">${items.map((item, i) => siteCard(item, i === 0))}</div>` :
          empty('Search', 'No matching journeys', 'Try another month or clear a filter.', button('Reset filters', { onClick: () => set(defaults) }))}
        ${filters.type === 'Groups' ? html`<p class="d-listing-foot">${button('See all group departures', { variant: 6, href: '/departures', after: 'ArrowRight' })}</p>` : nothing}
      </div>
    </div>
    ${siteFooter()}
  </div>`
}

export function siteSearch() {
  const filters = values()
  const items = results(filters)
  return html`<div class="d-page">
    ${siteHeader()}
    <div class="d-listing">
      <div class="d-listing-head"><div><p class="d-eyebrow"><span></span>Find a Journey</p><h1>Search Packages</h1>
        <p>Filter by month, duration, price and hotel category.</p></div></div>
    </div>
    <div class="d-listing-body">
      ${filterPanel(filters, 'search')}
      <div class="d-listing-main">
        <div class="d-result-bar"><span aria-live="polite">${items.length} ${items.length === 1 ? 'journey' : 'journeys'} found</span>
          ${button('Back to all packages', { variant: 6, size: 'sm', href: '/packages' })}</div>
        ${items.length ? html`<div class="d-cards d-cards-2">${items.map((item, i) => siteCard(item, i === 0))}</div>` : empty('Search', 'Nothing matched', 'Adjust a filter to see more journeys.', button('Reset filters', { onClick: () => set(defaults) }))}
      </div>
    </div>
    ${siteFooter()}
  </div>`
}

export function sitePackageDetail(pkg) {
  const slots = departures(pkg)
  const slot = slots.find(s => s.date === query().get('date') && s.seats) || nextSlot(pkg)
  const book = slot ? `/book/${pkg.id}/dates?date=${slot.date}` : '/customize'
  const tabs = ['Overview', 'Itinerary', 'Hotels', 'Inclusions']
  const saved = state.saved.includes(pkg.id)
  return html`<div class="d-page">
    ${siteHeader(`/packages?type=${values().type === 'All' ? '' : values().type}`)}
    <div class="d-detail">
      <div class="d-detail-media">
        ${photo(pkg.cover, pkg.name)}
        <span class="d-detail-tag">${pkg.type} · ${pkg.stars}-star</span>
      </div>
      <div class="d-detail-summary">
        <p class="d-eyebrow"><span></span>${pkg.type} Package</p>
        <h1>${pkg.name}</h1>
        <p class="d-detail-lede">${pkg.description}</p>
        <dl class="d-detail-facts">
          <div><dt>${icon('CalendarDays', 18)}Departure</dt><dd>${slot ? shortDate(slot.date) : 'On request'}</dd></div>
          <div><dt>${icon('Clock', 18)}Duration</dt><dd>${pkg.days} days</dd></div>
          <div><dt>${icon('MapPin', 18)}Route</dt><dd>${routeFor(pkg)}</dd></div>
          <div><dt>${icon('Users', 18)}Group</dt><dd>${slot ? `${slot.seats} seats left` : 'On request'}</dd></div>
        </dl>
        <div class="d-detail-price"><span>From</span><strong>${money(priceOf(pkg))}</strong><small>per person</small></div>
        <div class="d-detail-actions">${button(slot ? 'Book Now' : 'Request Dates', { href: book, after: 'ArrowRight', size: 'lg' })}
          ${button(saved ? 'Saved' : 'Save Package', { variant: 3, before: 'Heart', onClick: () => toggleSaved(pkg) })}
          ${iconButton('Share2', 'Share package', { variant: 3, size: 21, onClick: () => showDialog('share', { pkg }) })}</div>
        <p class="d-detail-note">${icon('ShieldCheck', 16)}No payment is taken online. Our team confirms availability first.</p>
      </div>
    </div>
    <div class="d-detail-tabs">
      ${segments('Package details', tabs, state.packageTab, tab => { state.packageTab = tab; refresh() }, 2)}
      <div class="d-tab-panel">${deskTab(pkg, slots)}</div>
    </div>
    <section class="d-section d-detail-departures">
      <div class="d-section-head"><div><p class="d-eyebrow"><span></span>Dates &amp; Availability</p><h2>Upcoming departures</h2></div></div>
      <div class="d-dep-list">${slots.filter(s => s.seats).slice(0, 6).map(s => html`<a class="d-dep" href=${`/package/${pkg.id}?date=${s.date}`}>
        <span class="d-dep-date">${icon('CalendarDays', 18)}<b>${shortDate(s.date)}</b><small>${monthLabel(s.date.slice(0, 7))}</small></span>
        <span class="d-dep-seats">${s.seats <= 6 ? `Only ${s.seats} seats` : `${s.seats} seats available`}</span>
        <span class="d-dep-price">${money(priceOf(pkg))}${icon('ArrowRight', 16)}</span>
      </a>`)}</div>
    </section>
    ${siteFooter()}
  </div>`
}

function deskTab(pkg, slots) {
  const first = pkg.id === 'madinah-first' ? 'Madinah' : 'Makkah'
  const plan = pkg.type === 'Hajj'
    ? [['Arrival & preparation', 'Meet your coordinator at Jeddah airport, settle into your Makkah hotel and attend a preparation session with your group.'],
      ['8–13 Dhul Hijjah · Days of Hajj', 'Travel to Mina, Arafat and Muzdalifah with your guide and complete the rites at Jamarat before returning for Tawaf and Sa’i.'],
      ['After Hajj · Madinah', 'Rest in Makkah, then continue to Madinah for the Prophet’s Mosque, Quba and Mount Uhud.'],
      [`Day ${pkg.days} · Return`, 'Check out and take your arranged airport transfer for the flight home.']]
    : [[`Day 1 · Arrival in ${first}`, `Your coordinator welcomes you at the airport and takes the group to the hotel in ${first}.`],
      [`Days 2–${Math.ceil(pkg.days * 0.5)} · ${first}`, first === 'Makkah' ? 'Perform Umrah with your guide and spend time in prayer at Masjid al-Haram.' : 'Visit the Prophet’s Mosque, Quba and Mount Uhud with your guide.'],
      [`Days ${Math.ceil(pkg.days * 0.5) + 1}–${pkg.days - 1} · ${first === 'Makkah' ? 'Madinah' : 'Makkah'}`, first === 'Makkah' ? 'Travel to Madinah for guided visits and quiet reflection.' : 'Prepare for Ihram at the Miqat and continue to Makkah for guided Umrah.'],
      [`Day ${pkg.days} · Return`, 'Check out and travel to the airport with your group.']]
  switch (state.packageTab) {
    case 'Itinerary': return html`<ol class="d-itinerary">${plan.map(([title, text], i) => html`<li><span>${String(i + 1).padStart(2, '0')}</span><div><b>${title}</b><p>${text}</p></div></li>`)}</ol>`
    case 'Hotels': return html`<div class="d-hotel"><div class="d-hotel-photo">${photo('hotel', 'Illustrative twin hotel room')}</div>
      <div><h3>${pkg.stars}-star accommodation</h3><p>Stay in Makkah near Masjid al-Haram and in Madinah near the Prophet’s Mosque. Choose a room preference when you book. Hotel names, walking distances and availability are confirmed with your quote.</p>
      <small>Room shown for illustration.</small></div></div>`
    case 'Inclusions': return html`<div class="d-inclusions"><div><h3>Included</h3><ul>${['Return flights from the agreed airport', `${pkg.stars}-star hotel accommodation`, 'Visa and permit assistance', 'Local group transfers', 'Guided visits and trip support'].map(t => html`<li>${icon('Check', 17)}${t}</li>`)}</ul></div>
      <div><h3>Not included</h3><p>Personal spending, travel insurance, extra baggage, government fees and meals not listed on your final quote.</p>
      <h3>Upcoming dates</h3><p>${slots.filter(s => s.seats).slice(0, 4).map(s => shortDate(s.date)).join(' · ') || 'On request'}</p></div></div>`
    default: return html`<div class="d-overview"><p>${pkg.description}</p>
      <ul class="d-checks">${['Guided visits in both holy cities', 'Airport transfers and group transport', 'Visa and document support', 'A coordinator reachable throughout'].map(t => html`<li>${icon('Check', 17)}${t}</li>`)}</ul>
      ${pkg.type === 'Hajj' ? html`<p class="d-detail-note">Hajj dates are provisional, subject to official announcements and permit approval.</p>` : nothing}</div>`
  }
}

export function siteDepartures() {
  const type = query().get('type') || 'All'
  const trips = groupTrips().filter(trip => type === 'All' || trip.pkg.type === type)
  return html`<div class="d-page">
    ${siteHeader('/departures')}
    <div class="d-listing">
      <div class="d-listing-head"><div><p class="d-eyebrow"><span></span>Scheduled Groups</p><h1>Group Departures</h1>
        <p>Every journey here travels as a group — one coach, one hotel block, one guide. It is how pilgrimage is affordable, and how it is normally done.</p></div></div>
      ${segments('Group type', ['All', 'Umrah', 'Hajj'], type, value => go(value === 'All' ? '/departures' : `/departures?type=${value}`, true))}
    </div>
    <ul class="d-group-why">
      <li>${icon('BusFront', 20)}<b>One coach</b><small>Airport to hotel and back, with the whole party.</small></li>
      <li>${icon('Users', 20)}<b>A guide throughout</b><small>Someone with the group through every rite, in your language.</small></li>
      <li>${icon('Wallet', 20)}<b>Shared cost</b><small>Shared transport and rooms keep the package affordable.</small></li>
    </ul>
    <div class="d-table">
      ${trips.map(({ pkg, date, returns, seats, group }) => html`<div class="d-table-row">
        <span class="d-table-photo">${photo(pkg.cover, pkg.name, true)}</span>
        <div><b>${pkg.name}</b><small>${shortDate(date)} – ${shortDate(returns)} · ${pkg.days} days</small></div>
        <span>${icon('Users', 16)}${group} travelling</span>
        <span class="d-seats">${seats} places left</span>
        <strong>${money(priceOf(pkg))}</strong>
        ${button('View', { href: detailUrl(pkg, date), size: 'sm' })}
      </div>`)}
    </div>
    ${siteFooter()}
  </div>`
}

export function siteSaved() {
  const items = packages.filter(p => state.saved.includes(p.id)).map(pkg => ({ pkg, ...nextSlot(pkg) }))
  return html`<div class="d-page">${siteHeader()}
    <div class="d-listing"><div class="d-listing-head"><div><p class="d-eyebrow"><span></span>Shortlist</p><h1>Saved Packages</h1>
      <p>Your shortlist on this device.</p></div></div></div>
    <div class="d-listing-body d-saved-body">
      ${items.length ? html`<div class="d-cards">${items.map(item => siteCard(item))}</div>` : empty('Heart', 'No saved packages yet', 'Use the heart on a package to keep it for later.', button('View Packages', { href: '/packages' }))}
    </div>${siteFooter()}</div>`
}
