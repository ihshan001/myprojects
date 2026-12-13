// Capture the phone home page for design review.
//   PORT=4173 node preview/shoot.mjs
import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'

const base = `http://127.0.0.1:${process.env.PORT || 4173}`
const W = 390, H = 844
const out = new URL('./', import.meta.url).pathname

const browser = await chromium.launch({
  executablePath: await sparticuz.executablePath(),
  args: [...sparticuz.args, '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote'],
  headless: true,
})
const page = await browser.newPage({ viewport: { width: W, height: H } })
await page.goto(`${base}/home`, { waitUntil: 'networkidle' })
await page.waitForSelector('#why')
await page.evaluate(() => document.fonts.ready)

// Walk the stage so every reveal has fired before we capture.
await page.evaluate(async () => {
  const stage = document.querySelector('.home')
  for (let y = 0; y < stage.scrollHeight; y += 200) {
    stage.scrollTop = y
    await new Promise(r => setTimeout(r, 35))
  }
  stage.scrollTop = 0
})
await page.waitForTimeout(500)

// Freeze motion and the countdown so no frame is caught mid-animation.
await page.evaluate(() => {
  document.querySelectorAll('[data-countdown]').forEach(n => n.removeAttribute('data-countdown'))
  document.querySelectorAll('.reveal').forEach(n => n.classList.add('is-in'))
  const css = document.createElement('style')
  css.textContent = 'html, body, .home, .home * { scroll-behavior: auto !important; transition: none !important; animation: none !important; }'
  document.head.append(css)
})

const total = await page.evaluate(() => document.querySelector('.home').scrollHeight)

// One frame per phone-height of the page, in scroll order.
const frames = []
for (let y = 0, i = 0; y + H <= total; y += H, i++) {
  await page.evaluate(v => { document.querySelector('.home').scrollTop = v }, y)
  await page.waitForTimeout(120)
  await page.evaluate(v => { document.querySelector('.home').scrollTop = v }, y)
  await page.waitForTimeout(280)
  // The pinned bar and section nav belong to the top of the page only.
  if (i > 0) await page.evaluate(() => document.querySelectorAll('.home-tools, .section-nav')
    .forEach(n => n.style.setProperty('visibility', 'hidden', 'important')))
  const file = `${out}home-frame-${String(i + 1).padStart(2, '0')}.png`
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: W, height: H } })
  frames.push(file)
}
// The tail: the stage cannot scroll past its end, so crop its foot.
const rest = total - frames.length * H
if (rest > 0) {
  await page.evaluate(() => { const s = document.querySelector('.home'); s.scrollTop = s.scrollHeight })
  await page.waitForTimeout(400)
  const file = `${out}home-frame-${String(frames.length + 1).padStart(2, '0')}.png`
  await page.screenshot({ path: file, clip: { x: 0, y: H - rest, width: W, height: rest } })
  frames.push(file)
}

console.log(JSON.stringify({ total, frames, count: frames.length }, null, 2))
await browser.close()
