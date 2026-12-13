// Screenshot one route at phone size. Usage:
//   node preview/shot.mjs /packages out [scrollTop] [width] [height]
import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'

const [route, name, scroll, w, h] = process.argv.slice(2)
const browser = await chromium.launch({
  executablePath: await sparticuz.executablePath(),
  args: [...sparticuz.args, '--no-sandbox', '--disable-gpu'], headless: true,
})
const page = await browser.newPage({
  viewport: { width: +(w || 386), height: +(h || 556) }, deviceScaleFactor: 2,
})
const errors = []
page.on('pageerror', e => errors.push(e.message))
await page.goto(`http://127.0.0.1:4173${route}`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1400)
if (+scroll) {
  await page.evaluate(y => {
    const s = document.querySelector('.screen-scroll')
    if (s) s.scrollTop = y
    else window.scrollTo(0, y)
  }, +scroll)
  await page.waitForTimeout(1100)
}
await page.screenshot({ path: `/tmp/${name}.png` })
console.log(`${name}: ${errors.length ? `ERR ${errors[0]}` : 'clean'}`)
await browser.close()
