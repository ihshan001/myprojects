import { html, nothing } from 'lit-html'
import { live } from 'lit-html/directives/live.js'
import {
  addDays, ageGroups, dateLabel, departures, monthLabel, money, partySize,
  payments, quote, rooms, routeFor, shortDate, tiers, priceOf, RATE } from '../catalog.js'
import {
  badge, button, contactFields, errorBox, icon, iconButton, list, notes, photo,
  radioCard, rows, select, tile,
} from '../ui.js'
import { siteFooter as deskFooter, siteHeader as deskHeader } from '../site/shell.js'
import { actions, screenHeader } from '../layout.js'
import { back, chatUrl, go, path, query, refresh, sendRequest, state, updateUrl, wide } from '../state.js'
import { detailUrl } from './packages.js'

const steps = [
  ['dates', 'Select Dates', 'Choose your preferred departure date.', datesStep],
  ['travelers', 'Travelers', 'Select number of travelers and package options.', travelersStep],
  ['method', 'How would you like to book?', 'Choose your preferred booking method.', methodStep],
  ['details', 'Your Booking Details', 'Please fill in your details to proceed.', detailsStep],
  ['extras', 'Additional Details', 'Help us make your journey perfect.', extrasStep],
  ['review', 'Review & Confirm', 'Please review your booking details.', reviewStep],
]
const toStep = step => `/book/${state.draft.packageId}/${step}`
const visit = step => go(toStep(step))
const reviewIndex = steps.length - 1

// Work on a copy when editing from Review. Back cancels; Review Booking applies it.
let editDraft
const draft = () => editDraft || state.draft
const edit = step => visit(`${step}?edit=1`)

// Keep personal data in memory only. Direct links to incomplete steps restart at dates.
export function prepareBooking(pkg, restoring) {
  const step = path()[2]
  const slots = departures(pkg)
  const initial = slots.find(s => s.seats && s.date === query().get('date')) || slots.find(s => s.seats)
  if (!initial) { updateUrl('/customize'); return }
  const newDate = !restoring && step === 'dates' && query().has('date') && initial.date !== state.draft?.date
  if (state.draft?.packageId !== pkg.id || newDate) {
    state.draft = {
      packageId: pkg.id, date: initial.date, month: initial.date.slice(0, 7),
      party: { adults: Math.min(2, initial.seats), children: 0, infants: 0 }, tier: tiers[0].name,
      name: '', phone: '', email: '', room: rooms[0], notes: '', payment: payments[0], accepted: false,
      completed: 0,
    }
    editDraft = null
  }
  const data = state.draft
  const index = step === 'whatsapp' ? 2 : steps.findIndex(([key]) => key === step)
  if (index < 0 || index > data.completed) updateUrl(toStep(steps[data.completed][0]))
  if (data.completed === reviewIndex && query().has('edit') && ['dates', 'travelers', 'details', 'extras'].includes(step)) {
    editDraft ??= structuredClone(data)
  } else {
    editDraft = null
    if (restoring && step === 'dates') updateUrl(`${toStep('dates')}?date=${data.date}`)
  }
}
function complete(index) {
  if (editDraft) {
    state.draft = editDraft
    editDraft = null
    back(toStep('review'))
    return
  }
  state.draft.completed = Math.max(state.draft.completed, index)
  visit(steps[index][0])
}
function continueButton(index, { submit = false, disabled = false } = {}) {
  const label = editDraft || index === reviewIndex ? 'Review Booking' : index === 4 ? 'Next' : 'Continue'
  return actions(button(label, {
    type: submit ? 'submit' : 'button', disabled,
    onClick: submit ? undefined : () => complete(index),
  }))
}

function datesStep(pkg) {
  const d = draft()
  const slots = departures(pkg)
  const months = [...new Set(slots.filter(s => s.seats).map(slot => slot.date.slice(0, 7)))]
  const index = months.indexOf(d.month)
  const start = new Date(`${d.month}-01T00:00:00Z`)
  const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate()
  const selectDay = date => {
    d.date = date
    if (!editDraft) updateUrl(`${toStep('dates')}?date=${date}`)
    refresh()
  }
  const changeMonth = offset => {
    d.month = months[index + offset]
    const choices = slots.filter(s => s.date.startsWith(d.month) && s.seats)
    selectDay((choices.find(s => s.seats >= partySize(d.party)) || choices[0]).date)
  }
  const selected = slots.find(slot => slot.date === d.date)
  const oversize = selected?.seats < partySize(d.party)
  return html`<div class="screen-scroll inset-screen date-step">
  <div class="calendar">
    <div class="calendar-top">
      ${iconButton('ChevronLeft', 'Previous departure month', { onClick: () => changeMonth(-1), disabled: index <= 0 })}
      <h2 aria-live="polite">${monthLabel(d.month)}</h2>
      ${iconButton('ChevronRight', 'Next departure month', { onClick: () => changeMonth(1), disabled: index === months.length - 1 })}
    </div>
    <div class="calendar-grid">
      ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(label => html`<span>${label}</span>`)}
      ${Array.from({ length: start.getUTCDay() }, () => html`<div></div>`)}
      ${Array.from({ length: days }, (_, i) => {
        const date = addDays(`${d.month}-01`, i)
        const slot = slots.find(s => s.date === date)
        const availability = !slot ? '' : !slot.seats ? 'full' : slot.seats <= 6 ? 'few' : 'available'
        return html`<button type="button" class=${`day ${availability}`} ?disabled=${!slot?.seats}
          aria-label=${`${dateLabel(date)}${slot ? ` · ${slot.seats} seats available` : ' · no departure'}`}
          aria-pressed=${date === d.date} @click=${() => selectDay(date)}>${i + 1}</button>`
      })}
    </div>
    <div class="legend"><span>Available</span><span>Few seats</span><span>Full</span></div>
  </div>
  <div class="selected-day surface surface-1">
    <div><small>Selected Date</small><b>${dateLabel(d.date)}</b></div>
    <div>From <strong>${money(priceOf(pkg))}</strong></div>
  </div>
  ${oversize ? errorBox('This departure has fewer seats than your group. Choose another date or reduce your group on the Travelers step.') :
    html`<p class="caption">${selected?.seats} seats left · ${pkg.days} days · ${pkg.name}</p>`}
  ${pkg.type === 'Hajj' ? html`<p class="caption">Hajj dates are provisional, subject to official announcements.</p>` : nothing}
  </div>
  ${continueButton(1, { disabled: !selected?.seats || (oversize && !!editDraft) })}`
}

// The Travelers and Booking Details screens share quantities and seat limits.
function travelerCounts(pkg, compact = false) {
  const { date, party } = draft()
  const seats = departures(pkg).find(slot => slot.date === date)?.seats || 0
  const adjust = (key, delta) => { party[key] += delta; refresh() }
  return html`<div class=${compact ? 'travelers compact' : 'travelers'}>
    ${ageGroups.map(({ id, label, ages }, i) => html`<div class="traveler">
      ${compact ? nothing : icon(['UserRound', 'Users', 'Baby'][i], 25)}
      <div><b>${label}</b><small>${ages}</small></div>
      <div class="stepper">
        ${iconButton('Minus', `Remove ${label.toLowerCase()}`, { size: 17, variant: 3, disabled: id === 'adults' ? party.adults <= Math.max(1, party.infants) : party[id] === 0, onClick: () => adjust(id, -1) })}
        <b aria-live="polite">${party[id]}</b>
        ${iconButton('Plus', `Add ${label.toLowerCase()}`, { size: 17, variant: 3, disabled: partySize(party) >= seats || (id === 'infants' && party.infants >= party.adults), onClick: () => adjust(id, 1) })}
      </div>
    </div>`)}
    ${partySize(party) > seats ? errorBox(`Only ${seats} seats available. Please reduce your group size.`) : nothing}
  </div>`
}
function travelersStep(pkg) {
  const d = draft()
  const seats = departures(pkg).find(slot => slot.date === d.date)?.seats || 0
  return html`<div class="screen-scroll inset-screen traveler-options">
    ${travelerCounts(pkg)}
    <fieldset class="tier-options"><legend class="form-heading">Choose Package Type</legend>
      ${tiers.map(tier => radioCard('tier', tier.name, tier.description, d.tier, value => { d.tier = value; refresh() }, money((pkg.price + tier.extra) * RATE)))}
    </fieldset>
    <p class="caption">Rates per adult. Children pay 75%, infants 10%. One infant per adult.</p>
    <div class="estimate" aria-live="polite">Estimated total <strong>${money(quote(pkg, d.party, d.tier).total * RATE)}</strong></div>
  </div>
  ${continueButton(2, { disabled: partySize(d.party) > seats })}`
}
function methodStep() {
  const option = (wa, benefits) => html`<section class="method-box surface surface-1">
    ${wa ? badge('Recommended', 4) : nothing}
    <div class="method-title">${wa ? tile('WhatsApp', 4, 42) : tile('Globe', 5, 40)}
      <h2>${wa ? 'Book via WhatsApp' : 'Book on Website'}</h2>
    </div>
    ${list(benefits)}
    ${wa ? button('Continue with WhatsApp', { block: true, variant: 5, before: 'WhatsApp', after: 'ChevronRight', onClick: () => visit('whatsapp') }) :
      button('Continue with Website', { block: true, variant: 7, after: 'ChevronRight', onClick: () => complete(3) })}
  </section>`
  return html`<div class="screen-scroll inset-screen booking-options">
    ${option(true, ['Chat with a travel expert', 'Get personalized assistance', 'Check availability and pricing'])}
    <div class="method-or">OR</div>
    ${option(false, ['Fill in booking details', 'Review your estimated total', 'Get a request reference'])}
  </div>`
}
function whatsappStep(pkg) {
  const cancel = () => back(toStep('method'))
  const { date, tier, party } = state.draft
  const message = [
    `Assalamu alaikum. I’d like to request ${pkg.name} on ${dateLabel(date)}.`,
    `${tier} · ${pkg.days} days`,
    ...ageGroups.filter(group => party[group.id]).map(group => `${group.label}: ${party[group.id]}`),
    `Estimated total: ${money(quote(pkg, party, tier).total * RATE)}`,
    'Could you please confirm availability?',
  ].join('\n')
  return html`<div class="screen-scroll inset-screen whatsapp-entry">
    ${iconButton('ChevronLeft', 'Back', { onClick: cancel, size: 26 })}
    ${tile('WhatsApp', 4, 67)}
    <h1>Continue to WhatsApp</h1>
    <p>You will be redirected to our official WhatsApp number to complete your booking.</p>
    <div class="chat-preview surface surface-1">
      <b>Our team will assist you with:</b>
      ${list(['Availability confirmation', 'Personalized recommendations', 'Booking and payments', 'Any questions you may have'])}
    </div>
    ${button('Open WhatsApp', { href: chatUrl(message), variant: 5, after: 'ExternalLink', newTab: true, block: true })}
    ${button('Cancel', { variant: 6, onClick: cancel })}
  </div>`
}
function detailsStep(pkg) {
  const d = draft()
  return html`<form class="screen-form" @input=${e => { d[e.target.name] = e.target.value }}
    @submit=${e => { e.preventDefault(); complete(4) }}>
    <div class="screen-scroll inset-screen form-stack personal-info">
      <h2 class="form-heading">Contact Information</h2>
      ${contactFields(d)}
      <h2 class="form-heading">Traveler Information</h2>
      ${travelerCounts(pkg, true)}
    </div>
    ${continueButton(4, { submit: true })}
  </form>`
}
function extrasStep() {
  const d = draft()
  return html`<form class="screen-form" @submit=${e => { e.preventDefault(); complete(reviewIndex) }}>
    <div class="screen-scroll inset-screen form-stack preferences">
      ${select('room', 'Room Preference', rooms, d.room, { onChange: e => { d.room = e.target.value } })}
      <div @input=${e => { d.notes = e.target.value }}>${notes('Special Requests (optional)', 'For example, an accessible room or dietary preferences', d.notes)}</div>
      <fieldset><legend class="form-heading">Payment Preference <span aria-hidden="true">*</span></legend>
        ${payments.map((payment, i) => radioCard('payment', payment, i ? 'Sent by the team after confirmation' : 'Arrange payment with our team', d.payment, value => { d.payment = value; refresh() }))}
      </fieldset>
      <label class="consent"><input type="checkbox" name="accepted" required .checked=${live(d.accepted)} @change=${e => { d.accepted = e.target.checked }} />
        <span>I agree to the <a href="/terms">Terms &amp; Conditions</a> and <a href="/privacy">Privacy Policy</a>.</span>
      </label>
    </div>
    ${continueButton(reviewIndex, { submit: true })}
  </form>`
}
function reviewStep(pkg) {
  const d = state.draft
  const { lines, total } = quote(pkg, d.party, d.tier)
  const totalLkr = total * RATE
  const editButton = (label, step) => iconButton('PencilLine', `Edit ${label}`, { size: 16, onClick: () => edit(step), disabled: state.sending })
  return html`<div class="screen-scroll inset-screen review">
    <div class="review-card surface surface-1">
      <div class="review-trip">${photo(pkg.cover, '', true)}<div><h2>${pkg.name}</h2><p>${pkg.days} Days Package</p></div></div>
      ${rows([
        ['Departure', html`${shortDate(d.date)}${editButton('departure', 'dates')}`],
        ['Return', shortDate(addDays(d.date, pkg.days - 1))], ['Destination', routeFor(pkg)],
        ['Package', html`${d.tier}${editButton('travelers', 'travelers')}`],
        ...ageGroups.map(g => [g.label, d.party[g.id]]),
      ])}
      <div class="review-total">
        <div><small>Total Amount</small><strong>${money(totalLkr)}</strong></div>
        <button type="button" class="text-link" aria-expanded=${d.detailsOpen ? 'true' : 'false'}
          @click=${() => { d.detailsOpen = !d.detailsOpen; refresh() }}>${d.detailsOpen ? 'Hide Details' : 'View Details'}</button>
      </div>
      ${d.detailsOpen ? html`<div class="review-more">
        <h2>Price Breakdown</h2>${rows(lines.map(item => [`${item.label} × ${item.count}`, money(item.amount * RATE)]))}
        <h2>Contact Information ${editButton('contact', 'details')}</h2>
        ${rows([['Full name', d.name], ['Mobile', d.phone], ['Email', d.email]])}
        <h2>Preferences ${editButton('preferences', 'extras')}</h2>
        ${rows([['Room', d.room], ['Payment', d.payment], ['Special requests', d.notes || 'None']])}
      </div>` : nothing}
    </div>
    <p class="caption">This is an estimate. Our team will confirm availability and the final price. No payment is taken now.</p>
  </div>
  ${actions(html`${errorBox(state.error)}
    ${button(state.sending ? 'Sending…' : 'Confirm Booking', { onClick: () => sendRequest({ kind: 'booking', ...d }), disabled: state.sending })}
    ${button('Confirm via WhatsApp', { variant: 3, before: 'WhatsApp', after: 'ChevronRight', onClick: () => visit('whatsapp'), disabled: state.sending })}
  `)}`
}
export function bookingPage(pkg, step) {
  if (step === 'whatsapp') return whatsappStep(pkg)
  const index = steps.findIndex(([key]) => key === step)
  const [, title, hint, renderStep] = steps[index]
  const previous = editDraft ? toStep('review') : index ? toStep(steps[index - 1][0]) : detailUrl(pkg, state.draft.date)
  if (!wide()) {
    return html`${screenHeader(title, hint, { onBack: () => back(previous), extra: `${step}-head` })}
      ${renderStep(pkg)}`
  }
  // Wide screens get a booking card inside the site shell; the step markup is shared.
  return html`<div class="d-page d-book-page">
    ${deskHeader()}
    <div class="d-book-wrap">
      <aside class="d-book-aside">
        <p class="d-eyebrow"><span></span>Booking ${index + 1} of ${steps.length}</p>
        <h1>${title}</h1>
        <p class="d-book-hint">${hint}</p>
        <ol class="d-book-steps">${steps.map(([key, label], i) => html`<li class=${i === index ? 'is-on' : i < index || (index === 0 && i === 0) ? 'is-done' : ''}>
          <span>${i + 1}</span>${label}</li>`)}</ol>
        <div class="d-book-summary">
          <span class="d-book-cover">${photo(pkg.cover, pkg.name, true)}</span>
          <div><b>${pkg.name}</b><small>${shortDate(state.draft.date)} · ${state.draft.party.adults + state.draft.party.children + state.draft.party.infants} travellers</small></div>
        </div>
        <p class="d-book-note">${icon('ShieldCheck', 16)}No payment is taken online. Your request is confirmed by our team.</p>
      </aside>
      <div class=${`d-book-card d-book-card-${step}`}>
        <div class="d-book-card-head">
          ${iconButton('ChevronLeft', 'Back', { size: 24, onClick: () => back(previous) })}
          <span>${title}</span>
        </div>
        ${renderStep(pkg)}
      </div>
    </div>
    ${deskFooter()}
  </div>`
}
