// Capture the phone home page for design review.
//   PORT=4173 node preview/shoot.mjs [path] [name]
import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'

const base = `http://127.0.0.1:${process.env.PORT || 4173}`
const W = 390, H = 844
const route = process.argv[2] || '/home'
const name = process.argv[3] || 'home'
const out = new URL('./', import.meta.url).pathname

// Drop frames from an earlier, longer run so the stitched sheet stays exact.
for (const f of (await import('node:fs')).readdirSync(out)) {
  if (f.startsWith(`${name}-frame-`) && f.endsWith('.png')) (await import('node:fs')).unlinkSync(out + f)
}
const browser = await chromium.launch({
  executablePath: await sparticuz.executablePath(),
  args: [...sparticuz.args, '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--no-zygote'],
  headless: true,
})
const page = await browser.newPage({ viewport: { width: W, height: H } })
page.on('pageerror', e => console.log('PAGEERROR', e.message))
await page.goto(base + route, { waitUntil: 'networkidle' })
await page.waitForSelector('.screen-scroll')
await page.evaluate(() => document.fonts.ready)

// Scroll the whole page once in a real user gesture so lazy images decode and
// every reveal fires while the motion code is still running.
await page.evaluate(async () => {
  const stage = document.querySelector('.screen-scroll')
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
  // The shared reveal engine uses is-in/is-out; force the arrived state and drop
  // the transition so no frame is caught mid-fade.
  document.querySelectorAll('[data-reveal], .reveal, .d-reveal').forEach(n => {
    n.style.transition = 'none'
    n.classList.remove('is-out')
    n.classList.add('is-in')
  })
  // Rails drift with the scroll; park them at rest so the sheet is stable.
  document.querySelectorAll('[data-drift] > *').forEach(n => { n.style.transform = 'none' })
  // Web Animations (the hero settle) are not CSS animations, so they need to be
  // cancelled explicitly or the frame catches the photograph mid-zoom.
  document.getAnimations().forEach(a => { a.cancel() })
  const css = document.createElement('style')
  // The stage fades its own edges; that would band the stitched sheet, so the
  // capture runs without it.
  css.textContent = '* { scroll-behavior: auto !important; transition: none !important; animation: none !important; }' +
    '.h-dock { display: none !important; }'
  document.head.append(css)
})

await page.evaluate(async () => {
  const withTimeout = p => Promise.race([p, new Promise(r => setTimeout(r, 1500))])
  await Promise.all([...document.images].map(i => withTimeout(i.decode?.().catch(() => {}) ?? Promise.resolve())))
})

const total = await page.evaluate(() => document.querySelector('.screen-scroll').scrollHeight)

const frames = []
for (let y = 0, i = 0; y + H <= total; y += H, i++) {
  await page.evaluate(v => { document.querySelector('.screen-scroll').scrollTop = v }, y)
  await page.waitForTimeout(120)
  await page.evaluate(v => { document.querySelector('.screen-scroll').scrollTop = v }, y)
  await page.waitForTimeout(280)
  const file = `${out}${name}-frame-${String(i + 1).padStart(2, '0')}.png`
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: W, height: H } })
  frames.push(file)
}
const rest = total - frames.length * H
if (rest > 0) {
  await page.evaluate(() => { const s = document.querySelector('.screen-scroll'); s.scrollTop = s.scrollHeight })
  await page.waitForTimeout(400)
  const file = `${out}${name}-frame-${String(frames.length + 1).padStart(2, '0')}.png`
  await page.screenshot({ path: file, clip: { x: 0, y: H - rest, width: W, height: rest } })
  frames.push(file)
}
console.log(JSON.stringify({ route, total, count: frames.length }))
await browser.close()
