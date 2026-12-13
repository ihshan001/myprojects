import { html } from 'lit-html'
import { badge, button, iconButton, input, radioCard, segments, select, tile } from '../ui.js'
import { screenHeader } from '../layout.js'
import { packages } from '../catalog.js'
import { packageCard } from './packages.js'
import { refresh, notify } from '../state.js'

// A live reference for the components used by the public pages. No duplicate sample CSS.
const variants = ['Primary', 'Secondary', 'Outline', 'On image', 'WhatsApp', 'Text link', 'Website']
let selected = 'All'
let choice = 'Standard'
export function designPage() {
  return html`${screenHeader('Design System', 'Live components from src/ui.js and src/styles/system.css.')}
  <div class="screen-scroll inset-screen design-page">
    <h2>Colors</h2><div class="flex flex-wrap gap-5">
      ${['ink','deep','muted','gold','honey','bronze','sand','ivory','pine'].map(color => html`
        <div class="swatch"><span style=${`background:var(--color-${color})`}></span>${color}</div>`)}</div>
    <h2>Buttons</h2><div class="flex flex-wrap items-center gap-4">
      ${variants.map((name, i) => html`<div class=${i === 3 ? 'on-dark' : ''}>
        ${button(`Button ${i + 1}`, { variant: i + 1, before: i === 4 ? 'WhatsApp' : undefined, after: i === 4 ? undefined : 'ArrowRight', onClick: () => notify(`.btn-${i + 1} · ${name}`) })}
        <p class="caption mt-2">.btn-${i + 1} · ${name}</p></div>`)}</div>
    <h2>Sizes &amp; icon buttons</h2><div class="flex items-center flex-wrap gap-4">
      ${['sm','md','lg'].map(size => button(size, { size, onClick: () => notify(`.btn-${size}`) }))}
      ${button('Disabled', { disabled: true })}
      ${[1,2,3,4].map(i => html`<div class=${i === 4 ? 'on-dark' : ''}>${iconButton('Heart', `Icon ${i}`, { variant: i, onClick: () => notify(`.icon-btn-${i}`) })}</div>`)}</div>
    <h2>Badges, tiles &amp; selectors</h2><div class="flex flex-wrap items-center gap-4">${badge('Umrah', 1, 'MoonStar')}${badge('Available',2)}${badge('Few seats',3)}${badge('Recommended',4)}
      ${[1,2,3,4,5].map(i => tile('CalendarDays', i))}
      ${segments('Pilgrimage', ['All','Umrah','Hajj'], selected, value => { selected = value; refresh() })}
    </div>
    <h2>Cards &amp; form controls</h2>
    <div class="grid gap-6 items-start">
      <div class="demo-card">${packageCard(packages[0])}</div>
      <div class="surface surface-1 form-stack p-4">
        ${input('name','Name',{ placeholder: 'Full name' })}${select('category','Category',['Hajj','Umrah'],'Hajj')}
        ${['Standard','Deluxe'].map(name => radioCard('option', name, 'Service level', choice, value => { choice = value; refresh() }))}
      </div>
    </div>
  </div>`
}
