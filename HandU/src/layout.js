import { html, nothing } from 'lit-html'
import { company } from './catalog.js'
import { button, icon, iconButton, logo } from './ui.js'
import { back, chatUrl, phoneUrl, state } from './state.js'

// A title bar and an action area sit outside each screen's scrolling region.
export function screenHeader(title, subtitle, { onBack = () => back(), right, extra = '' } = {}) {
  return html`<header class=${`screen-head ${extra}`}>
    <div class="title-row">
      ${iconButton('ChevronLeft', 'Back', { size: 26, onClick: onBack })}
      <h1>${title}</h1>${right || nothing}
    </div>
    ${subtitle ? html`<p>${subtitle}</p>` : nothing}
  </header>`
}
export const actions = content => html`<div class="screen-actions">${content}</div>`

const links = [
  ['Home', '/home', 'House'],
  ['Umrah Packages', '/packages?type=Umrah', 'Kaaba'],
  ['Hajj Packages', '/packages?type=Hajj', 'Mosque'],
  ['Group Departures', '/departures', 'Users'],
  ['Customize Trip', '/customize', 'ClipboardPenLine'],
  ['About Us', '/about', 'Info'],
  ['Why Choose Us', '/why-us', 'Star'],
  ['Gallery', '/gallery', 'Images'],
  ['FAQs', '/faqs', 'CircleHelp'],
  ['Contact Us', '/contact', 'Phone'],
]
export function menuPage() {
  return html`<div class="menu-screen">
    <h1 class="sr-only">Navigation</h1>
    <div class="menu-top">
      ${iconButton('ArrowLeft', 'Back', { onClick: () => back() })}
      ${logo('menu')}
      ${iconButton('X', 'Close navigation', { onClick: () => back() })}
    </div>
    <div class="screen-scroll">
      <nav aria-label="Main navigation">
        ${links.map(([label, url, glyph]) => html`<a href=${url}>${icon(glyph, 19)}${label}
          ${url === '/saved' && state.saved.length ? html`<small>${state.saved.length}</small>` : nothing}</a>`)}
      </nav>
      <div class="menu-legal"><a href="/terms">Terms &amp; Conditions</a><a href="/privacy">Privacy Policy</a></div>
    </div>
    <div class="menu-contact">
      <a href=${chatUrl()} target="_blank" rel="noreferrer">${icon('WhatsApp', 28)}<span>Chat on WhatsApp<b>${company.phone}</b></span></a>
      ${iconButton('Phone', 'Call us', { href: phoneUrl, variant: 4 })}
    </div>
  </div>`
}
export function notFound() {
  return html`${screenHeader('Page not found')}<div class="screen-scroll inset-screen text-center">
    <p class="mt-4 mb-7">We couldn’t find the page you were looking for.</p>${button('Go to Home', { href: '/home' })}</div>`
}
