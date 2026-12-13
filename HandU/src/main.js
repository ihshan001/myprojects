import { html, nothing, render } from 'lit-html'
import { keyed } from 'lit-html/directives/keyed.js'
import './styles.css'
import { packages } from './catalog.js'
import { back, dismiss, go, path, query, state, updateUrl } from './state.js'
import { icon } from './ui.js'
import { isWidePath } from './site/routes.js'
import { menuPage, notFound, waVisible, whatsappButton, whatsappSheet } from './layout.js'
import { home, splash, updateCountdown } from './pages/home.js'
import { catalogPage, savedPage, departuresPage, detailPage, searchPage, shareDialog } from './pages/packages.js'
import { prepareBooking, bookingPage } from './pages/booking.js'
import {
  aboutPage, bookingSuccess, contactPage, enquiryPage, faqPage, galleryPage, lightbox,
  madinahPage, movePhoto, policyPage, thankYou, whyPage,
} from './pages/info.js'
import { designPage } from './pages/design.js'
import { animate, paintChrome } from './motion.js'
import { wide } from './state.js'
import { siteHome } from './site/home.js'
import { siteAbout, siteContact, siteEnquiry, siteFaqs, siteGallery, siteNotFound, sitePolicy, siteWhy } from './site/content.js'
import { sitePackages, sitePackageDetail, siteSearch, siteDepartures, siteSaved } from './site/catalog.js'

const pages = new Map([
  ['', ['Hajj & Umrah', splash]],
  ['home', ['Next Trip', home]],
  ['packages', ['Packages', catalogPage]],
  ['booking-success', ['Booking Request', bookingSuccess]],
  ['menu', ['Navigation', menuPage]],
  ['search', ['Search Packages', searchPage]],
  ['why-us', ['Why Choose Us', whyPage]],
  ['gallery', ['Gallery', galleryPage]],
  ['about', ['About Us', aboutPage]],
  ['departures', ['Group Departures', departuresPage]],
  ['faqs', ['FAQs', faqPage]],
  ['contact', ['Contact Us', contactPage]],
  ['terms', ['Terms & Conditions', () => policyPage('terms')]],
  ['privacy', ['Privacy Policy', () => policyPage('privacy')]],
  ['madinah', ['Madinah', madinahPage]],
  ['thank-you', ['Thank You', thankYou]],
  ['saved', ['Saved Packages', savedPage]],
  ['customize', ['Customize Trip', () => enquiryPage('custom')]],
  ['message', ['Send a Message', () => enquiryPage('contact')]],
  ['design', ['Design System', designPage]],
])
// On a wide screen the landing and content pages are normal pages. The booking
// wizard, menu, gallery lightbox and result screens keep their focused layout.
// Routes that keep the phone layout even on a desktop: the splash, the menu, the
// cinematics and the booking wizard all need the focused screen flow.
export const isWide = () => wide() && isWidePath(path()[0])
const knownRoutes = new Set([...pages.keys(), 'package', 'book'])

const dialogs = {
  share: ['Share this package', shareDialog], lightbox: ['Gallery image', lightbox],
  whatsapp: ['Chat on WhatsApp', whatsappSheet],
}
const app = document.getElementById('app')
let page
function draw() {
  const name = state.dialog?.name
  const desk = isWide()
  const [section = '', first] = path()
  // The desktop site: one page shell with a top bar, footer and window scroll.
  const deskView = () => keyed(location.pathname, html`<div class="screen">${widePage()}</div>`)
  function widePage() {
    const pkg = packages.find(item => item.id === first)
    switch (section) {
      case '': return siteHome({ splashMode: true })
      case 'home': return siteHome()
      case 'packages': return sitePackages()
      case 'package': return pkg ? sitePackageDetail(pkg) : sitePackages()
      case 'search': return siteSearch()
      case 'departures': return siteDepartures()
      case 'saved': return siteSaved()
      case 'about': return siteAbout()
      case 'why-us': return siteWhy()
      case 'gallery': return siteGallery()
      case 'faqs': return siteFaqs()
      case 'book': return pkg ? bookingPage(pkg, path()[2]) : sitePackages()
      case 'contact': return siteContact()
      case 'customize': return siteEnquiry('custom')
      case 'message': return siteEnquiry('contact')
      case 'terms': return sitePolicy('terms')
      case 'privacy': return sitePolicy('privacy')
      default: return knownRoutes.has(section) ? siteHome() : siteNotFound()
    }
  }
  const modal = dialogs[name]
  if (!name) document.querySelector('.modal[open]')?.close()
  render(html`
    <main id="main" data-screen=${path()[0] || 'splash'} tabindex="-1">
      ${desk ? deskView() : keyed(location.pathname, html`<div class="screen">${page()}</div>`)}
    </main>
    ${waVisible() && !name ? whatsappButton() : nothing}
    <div role="status" class="toast">${state.notice ? html`<div>${icon('CircleCheck', 18)}${state.notice}</div>` : nothing}</div>
    ${modal ? html`<dialog class=${`modal modal-${name}`} aria-label=${modal[0]}
      @cancel=${e => { e.preventDefault(); dismiss() }} @click=${e => { if (e.target === e.currentTarget) dismiss() }}>
      ${modal[1]()}
    </dialog>` : nothing}
  `, app)
  if (name) document.querySelector('.modal:not([open])')?.showModal()
}
function route(event) {
  state.dialog = null
  state.packageTab = 'Overview'
  state.error = ''
  state.notice = ''
  if (path()[0] === 'packages' && query().has('search')) {
    const params = query()
    params.delete('search')
    updateUrl(`/search${params.size ? `?${params}` : ''}`)
  }
  const [section = '', id] = path()
  const pkg = packages.find(item => item.id === id)
  let [title, view] = (!id && pages.get(section)) || ['Page not found', notFound]
  if (section === 'package' && pkg) {
    title = pkg.name
    view = () => detailPage(pkg)
  }
  if (section === 'book' && pkg) {
    prepareBooking(pkg, event?.type === 'popstate')
    if (path()[0] !== 'book') return route(event)
    title = `Book ${pkg.name}`
    view = () => bookingPage(pkg, path()[2])
  }
  // A missing package id must never leave the old detail view on screen.
  if (section === 'package' && !pkg) view = () => catalogPage()
  page = view
  document.title = `${title} | Nur Al-Haram`
  app.classList.toggle('desk', isWide())
  draw()
  // Every screen opens at the top; the back button restores the earlier position.
  const scroll = app.querySelector('#main .screen-scroll')
  if (scroll) scroll.scrollTop = event?.type === 'popstate' ? history.state?.scroll || 0 : 0
  window.scrollTo({ top: event?.type === 'popstate' ? history.state?.scroll || 0 : 0, behavior: 'instant' })
  animate(app.querySelector('#main'), { fresh: true })
  // The button steps over the booking dock when the dock is showing.
  const fab = app.querySelector('.wa-fab')
  if (fab) {
    const sync = () => {
      const dock = app.querySelector('.h-dock')
      fab.classList.toggle('is-lifted', !!dock && dock.classList.contains('is-up'))
    }
    sync()
    const dock = app.querySelector('.h-dock')
    if (dock) {
      new MutationObserver(sync).observe(dock, { attributes: true, attributeFilter: ['class'] })
    }
  }
  if (event) document.getElementById('main').focus({ preventScroll: true })
}

// Keep normal deep links, modified clicks, phone calls and external apps intact.
document.addEventListener('click', event => {
  const a = event.target.closest('a')
  if (!a || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  if (a.target || a.origin !== location.origin || a.hash || a.download) return
  event.preventDefault()
  go(a.pathname + a.search)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !state.dialog && ['menu', 'search'].includes(path()[0])) back()
  if (state.dialog?.name !== 'lightbox') return
  if (event.key === 'ArrowLeft') movePhoto(-1)
  if (event.key === 'ArrowRight') movePhoto(1)
})
history.scrollRestoration = 'manual'
window.addEventListener('popstate', route)
matchMedia('(min-width: 960px) and (orientation: landscape)').addEventListener('change', () => {
  app.classList.toggle('desk', isWide())
  route()
})
document.addEventListener('view:navigate', route)
document.addEventListener('view:refresh', draw)
// The phone's browser chrome follows the brand's dark surface.
paintChrome()
route()
setInterval(updateCountdown, 1000)
