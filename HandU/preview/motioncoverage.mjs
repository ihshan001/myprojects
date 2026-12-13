// Guard: every route must actually animate, in both motion modes, and no block
// may be left hidden once it is fully on screen.
import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const browser = await chromium.launch({ executablePath: await sparticuz.executablePath(),
  args: [...sparticuz.args, '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote'], headless: true })
const base = `http://127.0.0.1:${process.env.PORT || 4173}`
const routes = ['/', '/home', '/packages', '/book/classic-umrah', '/package/classic-umrah', '/contact',
  '/departures', '/faqs', '/terms', '/search', '/customize', '/saved', '/about', '/gallery', '/privacy', '/why-us']
const staticOnly = new Set(['/', '/terms', '/about'])   // no scrolling list to animate
let bad = 0
for (const reduced of [false, true]) {
  for (const route of routes) {
    const p = await browser.newPage({ viewport: { width: 386, height: 556 }, ...(reduced ? { reducedMotion: 'reduce' } : {}) })
    const errs = []; p.on('pageerror', e => errs.push(e.message))
    await p.goto(base + route, { waitUntil: 'networkidle' })
    await p.waitForTimeout(700)
    const r = await p.evaluate(async () => {
      const sc = document.querySelector('.screen-scroll')
      const blocks = [...document.querySelectorAll('.reveal, [data-reveal]')]
      // A block must fade rather than pop: sample the first off-screen block.
      let faded = null
      const next = sc && blocks.find(n => n.getBoundingClientRect().top > sc.getBoundingClientRect().bottom)
      if (next) {
        const seen = []
        const id = setInterval(() => seen.push(+(+getComputedStyle(next).opacity).toFixed(2)), 30)
        next.scrollIntoView({ block: 'center', behavior: 'instant' })
        await new Promise(r => setTimeout(r, 900)); clearInterval(id)
        faded = [...new Set(seen)].some(v => v > 0.05 && v < 0.95)
      }
      let stranded = 0
      if (sc) for (let i = 0; i <= 4; i++) {
        sc.scrollTop = (sc.scrollHeight - sc.clientHeight) * (i / 4)
        await new Promise(r => setTimeout(r, 800))
        const st = sc.getBoundingClientRect()
        stranded += blocks.filter(n => {
          const b = n.getBoundingClientRect()
          return b.top >= st.top - 4 && b.bottom <= st.bottom + 4 && b.height > 10 && +getComputedStyle(n).opacity < 0.5
        }).length
      }
      return { blocks: blocks.length, faded, stranded,
        appOpacity: +getComputedStyle(document.querySelector('#app')).opacity }
    })
    const expectBlocks = !staticOnly.has(route)
    const ok = r.appOpacity === 1 && r.stranded === 0 && !errs.length
      && (!expectBlocks || r.blocks > 0) && (r.faded === null || r.faded === true)
    if (!ok) bad++
    console.log(ok ? 'ok  ' : 'FAIL', `${reduced ? 'reduced' : 'default'}`.padEnd(8), route.padEnd(23), JSON.stringify(r), errs[0] || '')
    await p.close()
  }
}
await browser.close()
console.log(bad ? `\n${bad} failing` : '\nall routes animate')
process.exit(bad ? 1 : 0)
