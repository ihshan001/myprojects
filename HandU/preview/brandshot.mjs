// Capture the same routes under a given brand to prove one block restyles all.
//   node preview/brandshot.mjs <brand|default> [outdir]
import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
import { mkdirSync } from 'node:fs'
const brand = process.argv[2] || 'default'
const out = (process.argv[3] || 'preview') + '/'
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ executablePath: await sparticuz.executablePath(), args:[...sparticuz.args,'--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote'], headless:true })
const shot = async (route, file, vp) => {
  const p = await b.newPage({ viewport: vp })
  p.on('pageerror', e => console.log('PAGEERROR', route, e.message))
  await p.goto('http://127.0.0.1:4173' + route, { waitUntil: 'networkidle' })
  if (brand !== 'default') await p.evaluate(b => document.documentElement.setAttribute('data-brand', b), brand)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(700)
  await p.evaluate(() => { const s=document.createElement('style'); s.textContent='*{transition:none!important;animation:none!important}'; document.head.append(s); document.getAnimations().forEach(a=>a.cancel()) })
  await p.waitForTimeout(250)
  await p.screenshot({ path: out + file })
  await p.close()
}
await shot('/home', `brand-${brand}-phone.png`, { width: 390, height: 844 })
await shot('/home', `brand-${brand}-desk.png`, { width: 1440, height: 1000 })
await b.close()
console.log('captured', brand)
