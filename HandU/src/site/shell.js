import { html, nothing } from 'lit-html'
import { company } from '../catalog.js'
import { back, chatUrl, dismiss, notify, phoneUrl, refresh, state } from '../state.js'
import { button, icon, iconButton, imagePath, logo, photo, tile } from '../ui.js'

// The wide layout is a normal page: one top bar, a scrolling landing or a centred
// content column, and a footer. Phone screens never render these parts.
const nav = [
  ['Home', '/home'],
  ['Umrah', '/packages?type=Umrah'],
  ['Hajj', '/packages?type=Hajj'],
  ['About Us', '/about'],
  ['Why Choose Us', '/home#why'],
  ['Contact', '/contact'],
]

// `active` is a path with an optional type filter; a link is current when its own
// path matches and, for the catalogue links, when the journey type matches too.
const isCurrent = (url, active) => {
  if (!active) return false
  const [linkPath, linkQuery] = url.split('?')
  const [activePath, activeQuery] = active.split('?')
  if (linkPath !== activePath) return false
  if (!linkQuery) return true
  return new URLSearchParams(linkQuery).get('type') === new URLSearchParams(activeQuery || '').get('type')
}

export function siteHeader(active = '') {
  return html`<header class="d-header">
    <a class="d-logo" href="/home">${logo()}</a>
    <nav class="d-nav" aria-label="Main navigation">
      ${nav.map(([label, url]) => html`<a href=${url} aria-current=${isCurrent(url, active) ? 'page' : nothing}>${label}</a>`)}
    </nav>
    <div class="d-head-tools">
      <a class="d-call" href=${phoneUrl}>${icon('Phone', 17)}${company.phone}</a>
      ${button('Book Your Journey', { href: '/packages', after: 'ArrowRight', extra: 'd-book' })}
      <a class="d-burger" href="/menu" aria-label="Open navigation">${icon('Menu', 24)}</a>
    </div>
  </header>`
}

export function siteFooter() {
  const links = {
    'Quick Links': [['Home', '/home'], ['Umrah Packages', '/packages?type=Umrah'], ['Hajj Packages', '/packages?type=Hajj'], ['About Us', '/about'], ['Why Choose Us', '/home#why'], ['Contact Us', '/contact']],
    'Help & Information': [['FAQs', '/faqs'], ['Terms & Conditions', '/terms'], ['Privacy Policy', '/privacy'], ['Gallery', '/gallery'], ['Customize Trip', '/customize']],
  }
  return html`<footer class="d-footer">
    <div class="d-footer-grid">
      <div class="d-foot-brand">
        <a href="/home">${logo('night')}</a>
        <p>Trusted Hajj &amp; Umrah services for a spiritual journey of a lifetime.</p>
        <div class="d-social">
          <a href=${chatUrl()} target="_blank" rel="noreferrer" aria-label="WhatsApp">${icon('WhatsApp', 19)}</a>
          <a href="/gallery" aria-label="Gallery">${icon('Images', 19)}</a>
          <a href="/contact" aria-label="Contact">${icon('Mail', 19)}</a>
        </div>
      </div>
      ${Object.entries(links).map(([title, items]) => html`<div class="d-foot-col"><h2>${title}</h2>
        ${items.map(([label, url]) => html`<a href=${url}>${label}</a>`)}</div>`)}
      <div class="d-foot-col"><h2>Contact Us</h2>
        <a href=${phoneUrl}>${icon('Phone', 16)}${company.phone}</a>
        <a href=${`mailto:${company.email}`}>${icon('Mail', 16)}${company.email}</a>
        <span>${icon('MapPin', 16)}${company.office}</span>
        <a href=${chatUrl()} target="_blank" rel="noreferrer">${icon('WhatsApp', 16)}Chat on WhatsApp</a>
      </div>
    </div>
    <div class="d-foot-base"><span>© ${new Date().getFullYear()} ${company.name}. All rights reserved.</span>
      <span class="d-motto">${icon('MoonStar', 15)}A journey closer to Allah</span></div>
  </footer>`
}


// Full-screen photo moments. On phones these fill the screen, on wide screens
// they sit in the same top bar and footer as every other page.
export function siteSplash() {
  return html`<section class="s-splash">
    <img class="s-splash-image" src=${imagePath('splash-night')} alt="Pilgrims at the Kaaba in Makkah at twilight" fetchpriority="high" />
    <div class="s-splash-glow" aria-hidden="true"></div>
    ${logo('night')}
    <div class="s-splash-copy">
      <h1>Your Journey.<span>Our Responsibility.</span></h1>
      <p>Trusted Hajj &amp; Umrah services<br />for a spiritual journey of a lifetime.</p>
    </div>
    <div class="s-splash-open">${button('Explore Packages', { block: true, size: 'lg', after: 'ArrowRight', href: '/home' })}</div>
  </section>`
}

const menuLinks = [
  ['Home', '/home', 'House'],
  ['Umrah Packages', '/packages?type=Umrah', 'Kaaba'],
  ['Hajj Packages', '/packages?type=Hajj', 'Mosque'],
  ['Group Departures', '/departures', 'Users'],
  ['Customize Trip', '/customize', 'ClipboardPenLine'],
  ['Search Packages', '/search', 'Search'],
  ['Saved Packages', '/saved', 'Heart'],
  ['About Us', '/about', 'Info'],
  ['Gallery', '/gallery', 'Images'],
  ['FAQs', '/faqs', 'CircleHelp'],
  ['Contact Us', '/contact', 'Phone'],
  ['Design System', '/design', 'PencilLine'],
]
export function siteMenu() {
  return html`<section class="s-menu">
    <h1 class="sr-only">Navigation</h1>
    <div class="s-menu-top">
      ${iconButton('ArrowLeft', 'Back', { onClick: () => back() })}
      ${logo('night')}
      ${iconButton('X', 'Close navigation', { onClick: () => back() })}
    </div>
    <nav aria-label="Main navigation">
      ${menuLinks.map(([label, url, glyph]) => html`<a href=${url}>${icon(glyph, 19)}${label}
        ${url === '/saved' && state.saved.length ? html`<small>${state.saved.length}</small>` : nothing}</a>`)}
    </nav>
    <div class="s-menu-legal"><a href="/terms">Terms &amp; Conditions</a><a href="/privacy">Privacy Policy</a></div>
    <div class="s-menu-contact">
      <a href=${chatUrl()} target="_blank" rel="noreferrer">${icon('WhatsApp', 24)}<span>Chat on WhatsApp<b>${company.phone}</b></span></a>
      ${iconButton('Phone', 'Call us', { href: phoneUrl, variant: 4 })}
    </div>
  </section>`
}

export function siteMadinah() {
  return html`<section class="s-photo-page">
    ${photo('madinah-sunset', 'Pilgrims approaching the Prophet’s Mosque in Madinah at sunset')}
    ${iconButton('ChevronLeft', 'Back', { onClick: () => back('/gallery'), size: 26 })}
    <h1 class="sr-only">Madinah</h1>${logo('night')}
  </section>`
}

function receiptBlock(title, text, action) {
  return html`<div class="s-page"><section class="s-receipt">
    ${iconButton('ChevronLeft', 'Go to Home', { href: '/home', size: 24 })}
    <div class="s-celebrate">${tile('Check', 3, 48)}</div>
    <h1>${title}</h1>
    <p>${text}</p>
    ${action}
  </section></div>`
}

export function siteReceipt() {
  const receipt = state.receipt
  if (receipt?.kind !== 'booking') return siteThankYou()
  return html`<div class="d-page">
    ${siteHeader()}
    <div class="s-page"><section class="s-receipt">
      <div class="s-celebrate">${tile('Check', 3, 48)}</div>
      <h1>Booking Request Sent!</h1>
      <p>Thank you for choosing Nur Al-Haram. Our team will contact you by phone or email to confirm your booking.</p>
      <p class="s-reference">Reference <strong>${receipt.reference}</strong></p>
      <p class="d-note">Pending confirmation. No payment has been taken.</p>
      <div class="s-receipt-actions">${button('View More Packages', { href: '/packages' })}
        ${button('Go to Home', { variant: 3, href: '/home' })}</div>
    </section></div>
    ${siteFooter()}
  </div>`
}

export function siteThankYou() {
  const receipt = state.receipt
  const message = { contact: 'Message Sent!', custom: 'Trip Request Sent!' }[receipt?.kind]
  return html`<div class="d-page">
    ${siteHeader()}
    <div class="s-page"><section class="s-receipt">
      <div class="s-celebrate">${tile('Check', 3, 48)}</div>
      <h1>Thank You</h1>
      ${message ? html`<p>${message} Our team will be in touch.</p><p class="s-reference">Reference <strong>${receipt.reference}</strong></p>` :
        html`<p>May Allah accept your journey and make it easy for you.</p>`}
      <div class="s-receipt-actions">${button('Explore More Packages', { href: '/packages' })}
        ${button('Back to Home', { variant: 3, href: '/home' })}</div>
    </section></div>
    ${siteFooter()}
  </div>`
}

export function siteLightbox() {
  const { items, index } = state.dialog
  const [image, category, title] = items[index]
  return html`<div class="s-lightbox">
    <div class="s-lightbox-top"><span>${category} · ${index + 1} of ${items.length}</span>${iconButton('X', 'Close photo', { onClick: dismiss })}</div>
    <img src=${imagePath(image)} alt=${title} />
    <div class="s-lightbox-bottom">${iconButton('ChevronLeft', 'Previous photo', { variant: 4, onClick: () => movePhoto(-1) })}
      <h2 aria-live="polite">${title}</h2>${iconButton('ChevronRight', 'Next photo', { variant: 4, onClick: () => movePhoto(1) })}
    </div>
  </div>`
}
export function movePhoto(delta) {
  const { items, index } = state.dialog
  state.dialog.index = (index + delta + items.length) % items.length
  refresh()
}

export function siteShare() {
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
