import { html, nothing } from 'lit-html'
import { company, isoDate } from '../catalog.js'
import { benefits, faqs, gallery, policies } from '../content.js'
import { accordions, button, icon, photo, segments } from '../ui.js'
import { chatUrl, phoneUrl, query, refresh, sendRequest, showDialog, state } from '../state.js'
import { siteFooter, siteHeader } from './shell.js'

function page(head, body, { extra = '', active = '' } = {}) {
  return html`<div class="d-page">
    ${siteHeader(active)}
    <div class=${`d-copy-page ${extra}`}>
      <header class="d-page-head">${head}</header>
      ${body}
    </div>
    ${siteFooter()}
  </div>`
}
const head = (heading, subtitle) => html`${heading ? html`<h1>${heading}</h1>` : nothing}${subtitle ? html`<p>${subtitle}</p>` : nothing}`

export function siteAbout() {
  const stats = [['142', 'Groups guided'], ['9,800', 'Pilgrims served'], ['4.9', 'Guest rating'], ['7', 'Curated packages']]
  const body = html`
    <div class="d-about">
      <div class="d-about-photo">${photo('makkah-day', 'The Makkah Clock Tower and the Grand Mosque')}</div>
      <div class="d-about-copy">
        <p class="d-lede">We help you plan a meaningful Hajj or Umrah journey. Our team in Jeddah brings your flights, hotel stays, transfers and guided visits together in one itinerary.</p>
        <p>From your first question about visas to your last ride to the airport, you’ll have a person to turn to.</p>
        <p>Whether you’re visiting the holy cities for the first time or returning with family, we want you to have time for what brought you here.</p>
        <dl class="d-stats">${stats.map(([value, label]) => html`<div><dt>${value}</dt><dd>${label}</dd></div>`)}</dl>
        ${button('Why Choose Us', { href: '/why-us', after: 'ArrowRight' })}
      </div>
    </div>
    <h2 class="d-sub-title">What guides us</h2>
    <div class="d-guide-cards">${benefits.map(([glyph, name, text]) => html`<article><span class="d-medallion">${icon(glyph, 22)}</span><b>${name}</b><p>${text}</p></article>`)}</div>`
  return page(head('About Nur Al-Haram', 'A Jeddah-based team helping pilgrims reach the two holy cities with care.'), body, { active: '/about' })
}

export function siteWhy() {
  const body = html`
    <div class="d-guide-cards">${benefits.map(([glyph, name, text]) => html`<article><span class="d-medallion">${icon(glyph, 22)}</span><b>${name}</b><p>${text}</p></article>`)}</div>
    <div class="d-callout">
      <div><h2>Still deciding?</h2><p>Speak to a coordinator about your dates, group and budget. There is no obligation.</p></div>
      ${button('Chat on WhatsApp', { href: chatUrl(), newTab: true, variant: 5, before: 'WhatsApp' })}
    </div>`
  return page(head('Why Choose Us', 'The care behind every journey we plan.'), body, { active: '/home#why' })
}

export function siteGallery() {
  const items = gallery.filter(item => item[1] === state.gallery)
  const body = html`
    <div class="d-gallery-tabs">${segments('Gallery categories', ['Makkah', 'Madinah', 'Our Groups'], state.gallery, value => { state.gallery = value; refresh() })}</div>
    <div class="d-gallery">
      ${items.map(([image, , caption], index) => html`<button type="button" @click=${() => showDialog('lightbox', { items, index })}>
        ${photo(image, '')}<span>${caption}</span></button>`)}
      ${state.gallery === 'Madinah' ? html`<a href="/madinah">${photo('madinah-sunset', '')}<span>Madinah at sunset</span></a>` : nothing}
    </div>
    <p class="d-note">Images illustrate our destinations and the group travel experience.</p>`
  return page(head('Gallery', 'Makkah, Madinah and the people who travel with us.'), body, { active: '/gallery' })
}

export function siteFaqs() {
  const body = html`
    <div class="d-faq-wide">${accordions(faqs, 'desk-faqs', true)}</div>
    <div class="d-callout">
      <div><h2>Still have a question?</h2><p>Our team replies on WhatsApp, usually within the hour.</p></div>
      ${button('Contact Us', { href: '/contact', after: 'ArrowRight' })}
    </div>`
  return page(head('Frequently Asked Questions', 'Everything you need before you request a journey.'), body)
}

const contactLink = (glyph, label, text, href, external = false) => html`<a class="d-contact-card" href=${href} target=${external ? '_blank' : nothing} rel="noreferrer">
  <span class="d-medallion">${icon(glyph, 21)}</span><b>${label}</b><span>${text}</span></a>`

export function siteContact() {
  const body = html`
    <div class="d-contact-grid">
      <div class="d-contact-list">
        ${contactLink('WhatsApp', 'WhatsApp', company.phone, chatUrl(), true)}
        ${contactLink('Phone', 'Phone', company.phone, phoneUrl)}
        ${contactLink('Mail', 'Email', company.email, `mailto:${company.email}`)}
        ${contactLink('MapPin', 'Office', `${company.office} · Sun–Thu, 9:00–18:00`, '/contact')}
      </div>
      <form class="d-contact-form" @submit=${event => {
        event.preventDefault()
        sendRequest({ kind: 'contact', ...Object.fromEntries(new FormData(event.currentTarget)) })
      }}>
        <h2>Send a message</h2>
        <label>Full name<input name="name" required maxlength="80" autocomplete="name" /></label>
        <label>Mobile number<input name="phone" required maxlength="30" inputmode="tel" autocomplete="tel" /></label>
        <label>Email address<input name="email" type="email" required maxlength="100" autocomplete="email" /></label>
        <label>How can we help?<textarea name="notes" rows="5" required maxlength="1200"></textarea></label>
        ${button('Send Message', { type: 'submit' })}
        <small>We use these details only to respond to your request.</small>
      </form>
    </div>`
  return page(head('Contact Us', 'We are here to help you plan, book and prepare.'), body, { active: '/contact' })
}

// Custom trip and message forms keep the same fields and API call as the phone
// screens, laid out in the wide content column.
export function siteEnquiry(kind) {
  const custom = kind === 'custom'
  const submit = event => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (custom) data.travelers = Number(data.travelers)
    sendRequest({ kind, ...data })
  }
  const body = html`
    <form class="d-contact-form d-enquiry" @submit=${submit}>
      ${custom ? html`
        <label>Pilgrimage<select name="trip" required><option>Umrah</option><option>Hajj</option></select></label>
        <label>Departure month<input name="month" type="month" required min=${isoDate(new Date()).slice(0, 7)} /></label>
        <label>Departure city<input name="origin" required maxlength="80" placeholder="City or nearest airport" /></label>
        <label>Travelers<input name="travelers" type="number" required min="1" max="100" value="2" /></label>
        <label>Hotel category<select name="hotel" required><option>No preference</option><option>3-star</option><option>4-star</option><option>5-star</option></select></label>
        <h2>Contact Information</h2>` : nothing}
      <label>Full name<input name="name" required maxlength="80" autocomplete="name" /></label>
      <label>Mobile number<input name="phone" required maxlength="30" inputmode="tel" autocomplete="tel" placeholder="+966 50 000 0000" /></label>
      <label>Email address<input name="email" type="email" required maxlength="100" autocomplete="email" /></label>
      <label>${custom ? 'Anything else?' : 'Message'}<textarea name="notes" rows="5" ${custom ? nothing : 'required'} maxlength="1200" placeholder=${custom ? 'Duration, budget or special requests' : 'How can we help?'}></textarea></label>
      ${button(state.sending ? 'Sending…' : custom ? 'Request a Custom Trip' : 'Send Message', { type: 'submit', disabled: state.sending })}
      <small>We use these details only to respond to your request. Read our <a href="/privacy">Privacy Policy</a>.</small>
    </form>
    ${state.error ? html`<p class="d-form-error" role="alert">${icon('CircleAlert', 17)}${state.error}</p>` : nothing}`
  const heading = custom ? ['Customize Your Trip', 'Tell us your dates, group and preferences and we will design the journey around you.'] : ['Send a Message', 'A question about visas, hotels or a group booking? Write to us.']
  return page(head(...heading), body, custom ? { extra: 'd-enquiry-page' } : {})
}

// Unknown links land on a real page instead of quietly showing the landing page.
export function siteNotFound() {
  const body = html`
    <div class="d-callout">
      <div><h2>That page has moved on</h2><p>The link you followed is not part of this site. Start from the packages, or ask us directly.</p></div>
      ${button('View Packages', { href: '/packages', after: 'ArrowRight' })}
    </div>`
  return page(head('Page not found', 'We could not find the page you asked for.'), body)
}

export function sitePolicy(name) {
  const { title: heading, intro, items } = policies[name]
  const body = html`
    <div class="d-policy">
      ${items.map(([label, text], i) => html`<section><h2>${i + 1}. ${label}</h2><p>${text}</p></section>`)}
      <p class="d-note">Questions about these terms? <a href="/contact">Contact our team</a>.</p>
    </div>`
  return page(head(heading, intro), body)
}
