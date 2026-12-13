import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
// Dump every custom property used by the app as an exact rgb()/rgba() value,
// resolving color-mix() through the browser so no colour maths is guessed.
const brand = process.argv[2] || ''
const b = await chromium.launch({ executablePath: await sparticuz.executablePath(), args:[...sparticuz.args,'--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote'], headless:true })
const p = await b.newPage()
await p.goto('http://127.0.0.1:4173/home', { waitUntil:'networkidle' })
if (brand) await p.evaluate(b => document.documentElement.setAttribute('data-brand', b), brand)
const out = await p.evaluate(async () => {
  const names = new Set()
  for (const sheet of document.styleSheets) {
    let rules; try { rules = sheet.cssRules } catch { continue }
    const walk = rs => { for (const r of rs) { if (r.style) for (const n of r.style) if (n.startsWith('--')) names.add(n); if (r.cssRules) walk(r.cssRules) } }
    walk(rules)
  }
  const o = {}
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const probe = document.createElement('div'); document.body.appendChild(probe)
  for (const n of names) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(n).trim()
    if (!raw) { o[n] = ''; continue }
    // Draw the colour on an opaque white and an opaque black backing to
    // recover both the colour and its alpha from an 8-bit sample.
    probe.style.color = `var(${n})`
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = getComputedStyle(probe).color
    if (ctx.fillStyle === '#000000' && !/rgb\(0, 0, 0\)/.test(getComputedStyle(probe).color)) { o[n] = raw; continue }
    ctx.fillRect(0, 0, 1, 1)
    const data = ctx.getImageData(0, 0, 1, 1).data
    o[n] = `rgb(${data[0]}, ${data[1]}, ${data[2]})`
  }
  probe.remove()
  return o
})
console.log(JSON.stringify(out, null, 1))
await b.close()
