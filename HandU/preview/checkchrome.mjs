// Confirms the browser-chrome colour comes from the theme and follows a brand
// swap. Run with the dev server up: node preview/checkchrome.mjs
import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const browser = await chromium.launch({
  executablePath: await sparticuz.executablePath(),
  args: [...sparticuz.args, '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote'],
  headless: true,
})
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
await page.goto(`http://127.0.0.1:${process.env.PORT || 4173}/home`, { waitUntil: 'networkidle' })
const chrome = () => page.evaluate(() => document.querySelector('meta[name=theme-color]').content)
const before = await chrome()
await page.evaluate(() => document.documentElement.setAttribute('data-brand', 'emerald'))
await page.waitForTimeout(250)
const after = await chrome()
console.log(JSON.stringify({ before, after, followed: before !== after }))
await browser.close()
