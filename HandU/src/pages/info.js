import { html, nothing } from 'lit-html'
import { company, isoDate } from '../catalog.js'
import { faqs, gallery, policies } from '../content.js'
import { actions, screenHeader } from '../layout.js'
import { back, chatUrl, dismiss, phoneUrl, query, refresh, sendRequest, showDialog, state } from '../state.js'
import {
  accordions, button, contactFields, errorBox, icon, iconButton, imagePath,
  input, logo, notes, photo, segments, select, tile,
} from '../ui.js'
import { benefits } from '../content.js'

export function aboutPage() {
  return html`${screenHeader('About Us')}
    <article class="screen-scroll inset-screen about">
      ${photo('makkah-day', 'The Makkah Clock Tower and the Grand Mosque')}
      <p>At Nur Al-Haram, we help you plan a meaningful Hajj or Umrah journey. Our team in Jeddah brings your flights, hotel stays, transfers and guided visits together in one itinerary.</p>
      <p>From your first question about visas to your last ride to the airport, you’ll have a person to turn to.</p>
      <p>Whether you’re visiting the holy cities for the first time or returning with family, we want you to have time for what brought you here.</p>
      ${button('Why Choose Us', { href: '/why-us', variant: 6, after: 'ChevronRight' })}
    </article>`
}
// The experience panels on the why-us screen: a gold medallion over a warm card.
function benefitList() {
  return html`<div class="benefits">${benefits.map(([glyph, title, text]) => html`<article class="benefit-card">
    <span class="medallion">${icon(glyph, 26)}</span>
    <div><h2>${title}</h2><p>${text}</p></div>
  </article>`)}</div>`
}
export function whyPage() {
  return html`${screenHeader('Why Choose Us')}
    <div class="screen-scroll inset-screen"><h2 class="sr-only">What makes our journeys different</h2>${benefitList()}</div>`
}
export function faqPage() {
  return html`${screenHeader('FAQs')}
    <div class="screen-scroll inset-screen">
      ${accordions(faqs, 'faq')}
      <p class="mt-5">Still have a question?</p>
      ${button('Contact Us', { variant: 6, href: '/contact', after: 'ChevronRight' })}
    </div>`
}
export function policyPage(page) {
  const { title, intro, items } = policies[page]
  return html`${screenHeader(title)}
    <article class="screen-scroll inset-screen policy">
      ${page === 'privacy' ? html`<p class="mb-4">${intro}</p>${accordions(items, 'privacy')}` :
        items.map(([label, text], i) => html`<section><h2>${i + 1}. ${label}</h2><p>${text}</p></section>`)}
      ${button('Contact Us', { variant: 6, after: 'ChevronRight', href: '/contact' })}
    </article>`
}

export function galleryPage() {
  const items = gallery.filter(item => item[1] === state.gallery)
  return html`${screenHeader('Gallery')}
    <div class="catalog-tools">
      ${segments('Gallery categories', ['Makkah', 'Madinah', 'Our Groups'], state.gallery, selection => { state.gallery = selection; refresh() })}
    </div>
    <div class="screen-scroll inset-screen">
      <div class="gallery-grid">
        ${items.map(([image, , title], index) => html`
          <button type="button" aria-label=${`View ${title}`} @click=${() => showDialog('lightbox', { items, index })}>
            ${photo(image, '', true)}
          </button>`)}
        ${state.gallery === 'Madinah' ? html`<a href="/madinah" aria-label="View Madinah at sunset">${photo('madinah-sunset')}</a>` : nothing}
      </div>
      <p class="caption mt-4">Images illustrate our destinations and the group travel experience.</p>
    </div>`
}
export function movePhoto(delta) {
  const { items, index } = state.dialog
  state.dialog.index = (index + delta + items.length) % items.length
  refresh()
}
export function lightbox() {
  const { items, index } = state.dialog
  const [image, category, title] = items[index]
  return html`<div class="lightbox">
    <div class="lightbox-top"><span>${category} · ${index + 1} of ${items.length}</span>${iconButton('X', 'Close photo', { onClick: dismiss })}</div>
    <img src=${imagePath(image)} alt=${title} />
    <div class="lightbox-bottom">${iconButton('ChevronLeft', 'Previous photo', { variant: 4, onClick: () => movePhoto(-1) })}
      <h2 aria-live="polite">${title}</h2>${iconButton('ChevronRight', 'Next photo', { variant: 4, onClick: () => movePhoto(1) })}
    </div>
  </div>`
}

export function contactPage() {
  const link = (glyph, label, text, href) => html`<a class="contact-row surface surface-1" href=${href}
    target=${href.startsWith('https:') ? '_blank' : nothing} rel="noreferrer">
    ${tile(glyph, 3, 24)}
    <div class="contact-text"><b>${label}</b><span>${text}</span></div>
    <span class="contact-go">${icon('ChevronRight', 17)}</span>
  </a>`
  return html`${screenHeader('Contact Us')}
    <div class="screen-scroll inset-screen contact-panel">
      <p class="contact-lead">Speak to a real person about your journey. We answer
        messages in English, Sinhala and Tamil.</p>

      <a class="contact-cta-main" href=${chatUrl()} target="_blank" rel="noreferrer">
        ${icon('WhatsApp', 26)}
        <div><b>Chat on WhatsApp</b><span>${company.replyTime}</span></div>
        ${icon('ArrowRight', 18)}
      </a>
      <p class="contact-cta-note">${icon('Clock', 12)} ${company.hours}</p>

      <h2 class="contact-head">Other ways to reach us</h2>
      <div class="contact-list">
        ${link('Phone', 'Call the office', company.phone, phoneUrl)}
        ${link('Mail', 'Email us', company.email, `mailto:${company.email}`)}
        ${link('MapPin', 'Visit us', `${company.address}, Sri Lanka`, 'https://maps.google.com/?q=Galle+Road+Colombo+03+Sri+Lanka')}
      </div>

      <div class="contact-hours">
        ${icon('Clock', 15)}
        <div><b>Office hours</b><span>${company.hours} · Closed Fridays</span></div>
      </div>

      ${button('Send a Message', { variant: 3, href: '/message', block: true, extra: 'mt-5' })}
      <p class="contact-foot">${company.licence} · Licensed since ${company.since}</p>
    </div>`
}
export function enquiryPage(kind) {
  const custom = kind === 'custom'
  const submit = event => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (custom) data.travelers = Number(data.travelers)
    sendRequest({ kind, ...data })
  }
  return html`${screenHeader(custom ? 'Customize Your Trip' : 'Send a Message')}
    <form class="screen-form" @submit=${submit}>
      <div class="screen-scroll inset-screen form-stack">
        ${custom ? html`
          ${select('trip', 'Pilgrimage', ['Umrah', 'Hajj'], query().get('type') || 'Umrah')}
          ${input('month', 'Departure month', { type: 'month', min: isoDate(new Date()).slice(0, 7) })}
          ${input('origin', 'Departure city', { placeholder: 'City or nearest airport' })}
          ${input('travelers', 'Travelers', { type: 'number', value: '2', min: 1, max: 100 })}
          ${select('hotel', 'Hotel category', ['No preference', '3-star', '4-star', '5-star'], 'No preference')}
          <h2 class="form-heading">Contact Information</h2>` : nothing}
        ${contactFields()}
        ${notes(custom ? 'Anything else? (optional)' : 'Message', custom ? 'Duration, budget or special requests' : 'How can we help?', '', !custom)}
        <p class="caption">We’ll use these details to respond to your request. <a class="underline" href="/privacy" target="_blank" rel="noopener">Privacy Policy</a></p>
      </div>
      ${actions(html`${errorBox(state.error)}${button(state.sending ? 'Sending…' : custom ? 'Request a Custom Trip' : 'Send Message', { type: 'submit', disabled: state.sending })}`)}
    </form>`
}

export function bookingSuccess() {
  const receipt = state.receipt
  if (receipt?.kind !== 'booking') return thankYou()
  return html`<div class="screen-scroll inset-screen success">
    ${iconButton('ChevronLeft', 'Back to Home', { href: '/home', size: 26 })}
    <div class="celebrate">${tile('Check', 3, 54)}</div>
    <h1>Booking Request Sent!</h1>
    <p>Thank you for choosing Nur Al-Haram. Our team will contact you by phone or email to confirm your booking.</p>
    <div class="reference-line">Reference <strong>${receipt.reference}</strong></div>
    <p class="caption">Pending confirmation. No payment has been taken.</p>
    <div class="grid gap-3 mt-8">
      ${button('View More Packages', { href: '/packages' })}
      ${button('Go to Home', { variant: 3, href: '/home' })}
    </div>
  </div>`
}
export function madinahPage() {
  return html`<section class="madinah">
    ${photo('madinah-sunset', 'Pilgrims approaching the Prophet’s Mosque in Madinah at sunset')}
    ${iconButton('ChevronLeft', 'Back', { onClick: () => back('/gallery'), size: 26 })}
    <h1 class="sr-only">Madinah</h1>${logo()}
  </section>`
}
export function thankYou() {
  const receipt = state.receipt
  const message = { contact: 'Message Sent!', custom: 'Trip Request Sent!' }[receipt?.kind]
  return html`<div class="screen-scroll thank-you">
    ${iconButton('ArrowLeft', 'Go to Home', { href: '/home', variant: 4 })}
    <div>
      <h1>Thank You</h1>
      ${message ? html`<p>${message} Our team will be in touch.</p><p>Reference <b>${receipt.reference}</b></p>` :
        html`<p>May Allah accept your journey<br />and make it easy for you.</p>`}
      ${button('Explore More Packages', { href: '/packages', block: true })}
    </div>
  </div>`
}
