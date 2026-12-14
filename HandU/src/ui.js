import { html, nothing } from 'lit-html'
import { ifDefined } from 'lit-html/directives/if-defined.js'
import { live } from 'lit-html/directives/live.js'
import { contactRules } from './contact.js'
import { company } from './catalog.js'
import {
  createElement,
  ArrowLeft, ArrowRight, X, ChevronDown, ChevronLeft, ChevronRight, Menu, Search,
  Heart, Share2, Phone, Mail, MapPin, CalendarDays,
  Plane, BusFront, Hotel, FileCheck2, Users, UserRound, Baby, Minus, Plus, Check, CircleCheck,
  Globe, BadgeCheck, Headset, HandHeart, BadgeDollarSign, Compass, PencilLine, Send,
  ExternalLink, Copy, Images, House, CircleHelp, Info, MoonStar, CircleAlert, Tag, ClipboardPenLine, PhoneCall,
  ShieldCheck, Clock, Star, Quote, ArrowUpRight, Building2,
  Diamond, Link, ClipboardList, Briefcase, Play, Store, Box, Wallet,
} from 'lucide'

const icons = {
  ArrowLeft, ArrowRight, X, ChevronDown, ChevronLeft, ChevronRight, Menu, Search,
  Heart, Share2, Phone, Mail, MapPin, CalendarDays,
  Plane, BusFront, Hotel, FileCheck2, Users, UserRound, Baby, Minus, Plus, Check, CircleCheck,
  Globe, BadgeCheck, Headset, HandHeart, BadgeDollarSign, Compass, PencilLine, Send,
  ExternalLink, Copy, Images, House, CircleHelp, Info, MoonStar, CircleAlert, Tag, ClipboardPenLine, PhoneCall,
  ShieldCheck, Clock, Star, Quote, ArrowUpRight, Building2,
  Diamond, Link, ClipboardList, Briefcase, Play, Store, Box, Wallet,
}
export function icon(name, size = 20, fill = false) {
  if (!name) return nothing
  if (name === 'Kaaba') return html`<svg class="ui-icon" width=${size} height=${size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
    <path d="m2 7 13-5 15 5v18l-15 5-13-5ZM4 10v2l10 3v-2zm12 3v2l12-3v-2zm2 5v8l4-1.5v-8Z" fill-rule="evenodd"/>
    <path d="M15 11 2 7v18l13 5Z" opacity=".22" fill="currentColor"/>
  </svg>`
  if (name === 'Mosque') return html`<svg class="ui-icon" width=${size} height=${size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
    <path d="M8 18c-2-7 5-7 8-13 3 6 10 6 8 13Zm-1 1h18v10h-6v-5l-3-3-3 3v5H7Zm-5-7h4v17H2Zm24 0h4v17h-4ZM1 9h6v2H1Zm24 0h6v2h-6ZM2 8V6l2-4 2 4v2Zm24 0V6l2-4 2 4v2ZM16 1a2.5 2.5 0 1 0 2.5 3A2.1 2.1 0 0 1 16 1Z"/>
  </svg>`
  if (name === 'WhatsApp') return html`<svg aria-hidden="true" class="ui-icon" width=${size} height=${size} viewBox="0 0 24 24" fill="currentColor">
    <path fill-rule="evenodd" d="M12.1 1.1a10.8 10.8 0 0 0-9.3 16.2L1.3 23l5.8-1.52A10.8 10.8 0 1 0 12.1 1.1ZM4.8 17.05l-.26-.45a9 9 0 1 1 3.1 3.1l-.4-.24-3.39.89Z"/>
    <path d="M7.9 6.8c-.4 0-1.6 1.2-1.6 2.8 0 1.7 1.2 3.3 1.4 3.5.24.22 2.26 3.5 5.74 4.45 2.1.59 3.1.28 3.95-.51.28-.25.8-1.53.62-1.94-.13-.27-2.34-1.34-2.74-1.43-.4-.1-.52.19-.76.48l-.9 1.05c-.22.28-.5.27-.94.07-1.47-.7-2.72-1.87-3.51-3.29-.26-.5.2-.72.53-1.18.29-.35.55-.58.4-1.01l-1.01-2.5c-.25-.62-.54-.5-1.18-.5Z"/>
  </svg>`
  if (name === 'Instagram') return html`<svg class="ui-icon" width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.4" cy="6.6" r=".9" fill="currentColor" stroke="none"/>
  </svg>`
  if (name === 'Facebook') return html`<svg class="ui-icon" width=${size} height=${size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M13.5 21v-7.4h2.5l.4-2.9h-2.9V8.9c0-.84.23-1.41 1.44-1.41h1.54V4.9c-.27-.04-1.18-.11-2.24-.11-2.22 0-3.74 1.35-3.74 3.84v2.14H8v2.9h2.44V21Z"/>
  </svg>`
  if (name === 'Youtube') return html`<svg class="ui-icon" width=${size} height=${size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M21.6 7.9a2.5 2.5 0 0 0-1.75-1.76C18.28 5.7 12 5.7 12 5.7s-6.28 0-7.85.44A2.5 2.5 0 0 0 2.4 7.9 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.1 2.5 2.5 0 0 0 1.75 1.76C5.72 18.3 12 18.3 12 18.3s6.28 0 7.85-.44a2.5 2.5 0 0 0 1.75-1.76A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.1ZM10.2 15V9l5.2 3Z"/>
  </svg>`
  return createElement(icons[name], { width: size, height: size, 'stroke-width': 1.8, 'aria-hidden': true, class: 'ui-icon', fill: fill ? 'currentColor' : 'none' })
}

export function logo(variant = 'day') {
  return html`<div class=${`brand brand-${variant}`}>
    <img src="/emblem.svg" width="70" height="70" alt="" />
    <span>${company.name}</span><small>Hajj &amp; Umrah</small>
  </div>`
}

export function ornament() {
  return html`<svg class="ornament" aria-hidden="true" viewBox="0 0 144 28" fill="none" stroke="currentColor">
    <path d="M0 14h42m60 0h42M49 14h8m30 0h8"/>
    <path d="m43 14 3-3 3 3-3 3zm52 0 3-3 3 3-3 3Z" fill="currentColor"/>
    <path d="M72 1.5c3.1 4 4 5.4 9 3.5-.9 5 .5 6 3.5 9-3.7 2.4-4.6 5.7-3.5 9-5.1-1.2-6-.1-9 3.5-3-3.6-3.9-4.7-9-3.5 1.1-3.3.2-6.6-3.5-9 3-3 4.4-4 3.5-9 5 1.9 5.9.5 9-3.5Z"/>
    <path d="m72 5 2 5 5-3-3 5 5 2-5 2 3 5-5-3-2 5-2-5-5 3 3-5-5-2 5-2-3-5 5 3Z" fill="currentColor" stroke="none"/>
  </svg>`
}

// A "go and see the rest" control. One component so every section head — the
// home sections, the gallery, the reviews rail — offers the same affordance
// instead of three slightly different text links.
export function actionLink(label, href) {
  return html`<a class="action-link" href=${href}><span>${label}</span><i>${icon('ArrowRight', 14)}</i></a>`
}

// Variants are numbered consistently with the stylesheet and the /design page.
export function button(label, {
  variant = 1, size = 'md', href, before, after, onClick, type = 'button',
  disabled = false, block = false, newTab = false, extra = '',
} = {}) {
  const classes = `btn btn-${variant} btn-${size} ${block ? 'btn-block' : ''} ${extra}`
  const contents = html`${icon(before, size === 'sm' ? 16 : 19)}<span>${label}</span>${icon(after, size === 'sm' ? 16 : 19)}`
  if (href) return html`<a class=${classes} href=${href} target=${newTab ? '_blank' : nothing}
    rel=${newTab ? 'noopener noreferrer' : nothing} @click=${onClick || nothing}>${contents}</a>`
  return html`<button class=${classes} type=${type} ?disabled=${disabled} @click=${onClick || nothing}>${contents}</button>`
}
export function iconButton(name, label, { variant = 1, size = 21, href, onClick, disabled, pressed, count, extra = '' } = {}) {
  const classes = `icon-btn icon-btn-${variant} ${extra}`
  const contents = html`${icon(name, size, pressed)}${count ? html`<span class="counter-dot">${count}</span>` : nothing}`
  if (href) return html`<a class=${classes} aria-label=${label} title=${label} href=${href}>${contents}</a>`
  return html`<button type="button" class=${classes} aria-label=${label} title=${label} aria-pressed=${ifDefined(pressed)}
    ?disabled=${disabled} @click=${onClick || nothing}>${contents}</button>`
}
export const badge = (label, variant = 1, glyph) => html`<span class="badge badge-${variant}">${icon(glyph, 14)}${label}</span>`
export const tile = (glyph, variant = 1, size = 24) => html`<span class="tile tile-${variant}">${icon(glyph, size)}</span>`
export function segments(label, options, selected, select, variant = 1) {
  return html`<div class="segments segments-${variant}" role="group" aria-label=${label}>
    ${options.map(option => html`<button type="button" aria-pressed=${selected === option} @click=${() => select(option)}>${option}</button>`)}
  </div>`
}
export const empty = (glyph, title, text, action) => html`<div class="empty-state surface surface-1">
  ${tile(glyph, 1, 28)}<h2>${title}</h2><p>${text}</p>${action}
</div>`
export const list = items => html`<ul class="checklist">${items.map(item => html`<li>${icon('Check', 17)}${item}</li>`)}</ul>`
export function accordions(items, group, firstOpen = false) {
  return html`<div class="accordion">${items.map(([question, answer], i) => html`
    <details name=${group} ?open=${firstOpen && i === 0}>
      <summary>${question}${icon('ChevronRight', 17)}</summary><p>${answer}</p>
    </details>`)}</div>`
}
export const rows = items => html`<dl class="data-rows">${items.map(([key, value]) => html`
  <div><dt>${key}</dt><dd>${value}</dd></div>`)}</dl>`

export const field = (label, content, required = true) => html`
  <label class="field"><span>${label}${required ? html`<span class="req" aria-hidden="true"> *</span>` : nothing}</span>${content}</label>`
export function input(name, label, options = {}) {
  const { type = 'text', placeholder = '', value = '', required = true, autocomplete, min, max, pattern, message, maxLength = 100 } = options
  return field(label, html`<input class="control" .value=${value} name=${name} type=${type} placeholder=${placeholder}
    ?required=${required} autocomplete=${ifDefined(autocomplete)} min=${ifDefined(min)} max=${ifDefined(max)}
    pattern=${ifDefined(pattern?.source)} title=${ifDefined(message)} maxlength=${maxLength} />`, required)
}
export function select(name, label, options, selected, { onChange, required = true } = {}) {
  return field(label, html`<span class="select-wrap">
    <select name=${name} ?required=${required} class="control" @change=${onChange || nothing}>
      ${options.map(item => {
        const [value, text] = Array.isArray(item) ? item : [item, item]
        return html`<option value=${value} .selected=${value === selected}>${text}</option>`
      })}
    </select>${icon('ChevronDown', 17)}
  </span>`, required)
}
export const notes = (label, placeholder, value = '', required = false) => field(label, html`
  <textarea class="control" name="notes" ?required=${required} placeholder=${placeholder} rows="4" maxlength="1200" .value=${value}></textarea>`, required)
export function radioCard(group, value, description, selected, change, aside) {
  return html`<label class="radio-card"><input type="radio" name=${group} .checked=${live(selected === value)} value=${value} @change=${() => change(value)} />
    <span><b>${value}</b><small>${description}</small></span>${aside ? html`<strong>${aside}</strong>` : nothing}</label>`
}
export function contactFields(values = {}) {
  return Object.entries(contactRules).map(([key, options]) =>
    input(key, options.label, { ...options, value: values[key] }))
}
export const errorBox = message => message ? html`<div class="error-box" role="alert">${icon('CircleAlert', 18)}${message}</div>` : nothing

const thumbnails = new Set(['clock-tower', 'courtyard', 'guide', 'hajj', 'hotel', 'kaaba-detail', 'mina', 'umrah'])
export const imagePath = (name, small = false) => `/images/${name}${small && thumbnails.has(name) ? '-sm' : ''}.webp`
export const photo = (name, alt = '', small = false) => html`<img class="cover" data-photo=${name} src=${imagePath(name, small)} alt=${alt} loading="lazy" />`
