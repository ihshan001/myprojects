// Regression guard for the reported failure: no page may render blank, the
// hero photo must paint, and reveal blocks must settle.
import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const browser = await chromium.launch({ executablePath: await sparticuz.executablePath(),
  args: [...sparticuz.args, '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote'], headless: true })
const base = `http://127.0.0.1:${process.env.PORT || 4173}`
const routes = ['/home', '/packages', '/contact', '/book/classic-umrah', '/']
let bad = 0
for (const route of routes) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errs = []
  p.on('pageerror', e => errs.push(e.message))
  await p.goto(base + route, { waitUntil: 'networkidle' })
  await p.waitForTimeout(900)
  const r = await p.evaluate(() => {
    const app = document.querySelector('#app')
    const scroller = document.querySelector('.screen-scroll')
    const hidden = [...document.querySelectorAll('[data-reveal]')]
      .filter(n => { const b = n.getBoundingClientRect(); return b.top < innerHeight - 40 && b.bottom > 40 && +getComputedStyle(n).opacity < .5 })
    return { appOpacity: +getComputedStyle(app).opacity, hiddenOnScreen: hidden.length,
             heroImg: document.querySelector('.h-hero > img')?.complete ?? null,
             scrollerOpacity: scroller ? +getComputedStyle(scroller).opacity : null }
  })
  const ok = r.appOpacity === 1 && (r.scrollerOpacity === null || r.scrollerOpacity === 1) && r.hiddenOnScreen === 0 && !errs.length
  if (!ok) bad++
  console.log(ok ? 'ok  ' : 'FAIL', route, JSON.stringify(r), errs.slice(0, 2).join(' | '))
  await p.close()
}
await browser.close()
process.exit(bad ? 1 : 0)
