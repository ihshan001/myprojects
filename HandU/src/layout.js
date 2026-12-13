import { html, nothing } from 'lit-html'
import { company } from './catalog.js'
import { button, icon, iconButton, logo } from './ui.js'
import { back, chatUrl, dismiss, path, phoneUrl, refresh, showDialog, state } from './state.js'
import { waUrl, whatsappFlow } from './whatsapp.js'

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

/* A WhatsApp button that stays on screen on every route, so a question can be
   asked the moment it comes up. It opens a short sheet of questions first: the
   visitor answers only what they want to, those answers become the message that
   is already typed when WhatsApp opens, and skipping straight to the chat stays
   one tap away.

   Hidden on the splash, where nothing has been seen yet, and on the menu, where
   it would sit on top of the navigation. */
export const waVisible = () => !['', 'menu', 'design'].includes(path()[0])

export function whatsappButton() {
  return html`<button type="button" class="wa-fab" @click=${() => showDialog('whatsapp')}
    aria-label="Chat with us on WhatsApp">
    ${icon('WhatsApp', 25)}
    <span class="wa-fab-label">WhatsApp</span>
  </button>`
}

export function whatsappSheet() {
  const flow = whatsappFlow
  const answers = state.waAnswers || {}
  // Tapping a chosen answer again clears it, so nothing is mandatory.
  const choose = (key, option) => {
    state.waAnswers = { ...answers, [key]: answers[key] === option ? '' : option }
    refresh()
  }
  return html`<div class="wa-sheet">
    <div class="wa-sheet-head">
      <span class="wa-sheet-icon">${icon('WhatsApp', 22)}</span>
      <div><h2>${flow.title}</h2><p>${flow.intro}</p></div>
    </div>
    <div class="wa-ask">
      ${flow.questions.map(q => html`<fieldset class="wa-q">
        <legend>${q.label}</legend>
        <div class="wa-opts">
          ${q.options.map(option => html`<button type="button"
            class=${`wa-opt${answers[q.key] === option ? ' is-on' : ''}`}
            aria-pressed=${answers[q.key] === option ? 'true' : 'false'}
            @click=${() => choose(q.key, option)}>${option}</button>`)}
        </div>
      </fieldset>`)}
    </div>
    <a class="wa-send" href=${waUrl(flow.compose(answers))} target="_blank" rel="noreferrer"
      @click=${() => dismiss()}>
      ${icon('WhatsApp', 19)}<span>Start the chat</span>${icon('ArrowRight', 17)}
    </a>
    <a class="wa-skip" href=${waUrl()} target="_blank" rel="noreferrer" @click=${() => dismiss()}>
      Skip the questions
    </a>
  </div>`
}
