import { company } from './catalog.js'

function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem('nur-saved'))
    if (Array.isArray(saved)) return saved
  } catch { /* Storage may be disabled. In-memory favorites still work. */ }
  return []
}

function readReceipt() {
  try {
    const receipt = JSON.parse(sessionStorage.getItem('nur-receipt'))
    if (receipt?.kind && receipt?.reference) return receipt
  } catch { /* Keep the reference for this view only. */ }
  return null
}

export const state = {
  saved: readSaved(), dialog: null, notice: '',
  gallery: 'Makkah', packageTab: 'Overview', draft: null, receipt: readReceipt(),
  sending: false, error: '', reviewIndex: 0,
}

export const refresh = () => document.dispatchEvent(new Event('view:refresh'))
// From 960 px in landscape the site renders as a normal page instead of the
// portrait stage. Phones and small tablets keep the screen-by-screen flow.
export const wide = () => matchMedia('(min-width: 960px) and (orientation: landscape)').matches
export const path = () => location.pathname.split('/').filter(Boolean)
export const query = () => new URLSearchParams(location.search)
// The browser and the in-app back arrows use the same screen history. Menu and
// search are pickers: after making a choice Back should skip the picker.
export function go(url, replace = false) {
  const from = location.pathname + location.search
  if (replace || path()[0] === 'menu') {
    history.replaceState({ ...history.state, scroll: 0 }, '', url)
  } else {
    // Remember where the reader was so Back can return there. New pages always
    // open at the top (see route() in main.js).
    const stage = document.querySelector('#main .screen-scroll')
    history.replaceState({ ...history.state, scroll: stage ? stage.scrollTop : window.scrollY }, '', from)
    history.pushState({ from, scroll: 0 }, '', url)
  }
  document.dispatchEvent(new Event('view:navigate'))
}
export function back(fallback = '/home') {
  // A choice made in the menu replaces the picker, so Back skips it; deep
  // links have no earlier screen and fall back to the destination's parent.
  if (history.state?.from) history.back()
  else go(fallback, true)
}
export function updateUrl(url) {
  history.replaceState(history.state, '', url)
}

export function showDialog(name, data = {}) {
  state.dialog = { name, ...data }
  refresh()
}
export function dismiss() {
  state.dialog = null
  refresh()
}

let timer
export function notify(message) {
  state.notice = message
  refresh()
  clearTimeout(timer)
  timer = setTimeout(() => { state.notice = ''; refresh() }, 2500)
}
export function toggleSaved(pkg) {
  const add = !state.saved.includes(pkg.id)
  state.saved = add ? [...state.saved, pkg.id] : state.saved.filter(id => id !== pkg.id)
  try { localStorage.setItem('nur-saved', JSON.stringify(state.saved)) } catch { /* Use this tab only. */ }
  notify(add ? 'Package saved' : 'Removed from saved packages')
}

export const phoneUrl = `tel:${company.phone.replaceAll(' ', '')}`
export function chatUrl(message = 'Assalamu alaikum, I would like to know more about your Hajj and Umrah packages.') {
  return `https://wa.me/${company.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
}

export async function sendRequest(data) {
  if (state.sending) return
  const origin = location.href
  const sentDraft = data.kind === 'booking' ? state.draft : null
  state.sending = true
  state.error = ''
  refresh()
  try {
    const response = await fetch('/api/requests', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    })
    const result = await response.json()
    if (!response.ok || !result.reference) {
      state.error = result.error || 'Your request could not be saved. Please check your details.'
      return
    }
    state.receipt = { kind: data.kind, reference: result.reference }
    try { sessionStorage.setItem('nur-receipt', JSON.stringify(state.receipt)) } catch { /* This view still shows it. */ }
    const sameBooking = sentDraft && sentDraft === state.draft
    if (sameBooking) state.draft = null
    if (origin === location.href || (sameBooking && path()[0] === 'book')) go(data.kind === 'booking' ? '/booking-success' : '/thank-you', true)
    else notify(`Request received · ${result.reference}`)
  } catch {
    state.error = 'We couldn’t reach the booking office. Check your connection and try again.'
  } finally {
    state.sending = false
    refresh()
  }
}
