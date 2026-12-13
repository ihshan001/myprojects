import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const b = await chromium.launch({ executablePath: await sparticuz.executablePath(),
  args:[...sparticuz.args,'--no-sandbox','--disable-gpu'], headless:true })
const p = await b.newPage({ viewport:{width:386,height:556}, deviceScaleFactor:2 })
await p.goto('http://127.0.0.1:4173/home', { waitUntil:'networkidle' }); await p.waitForTimeout(1500)

const state = () => p.evaluate(()=>{
  const bar=document.querySelector('.h-top')
  const r=bar.getBoundingClientRect()
  return { hidden:bar.classList.contains('is-hidden'), stuck:bar.classList.contains('is-stuck'),
    top:Math.round(r.top), transform:getComputedStyle(bar).transform }
})
const scrollTo = async y => { await p.evaluate(v=>{document.querySelector('.screen-scroll').scrollTop=v}, y); await p.waitForTimeout(450) }

console.log('at top       ', JSON.stringify(await state()))
await scrollTo(300); console.log('scrolled down', JSON.stringify(await state()))
await scrollTo(600); console.log('further down ', JSON.stringify(await state()))
await p.screenshot({ path:'/tmp/hdr-down.png' })
await scrollTo(450); console.log('scrolled up  ', JSON.stringify(await state()))
await p.screenshot({ path:'/tmp/hdr-up.png' })
await scrollTo(0);   console.log('back to top  ', JSON.stringify(await state()))

// A tiny jitter must not toggle it
await scrollTo(500); await scrollTo(504); await scrollTo(508)
console.log('tiny nudges  ', JSON.stringify(await state()))

// The bar must never cover the content it sits over after hiding
const covered = await p.evaluate(()=>{
  const bar=document.querySelector('.h-top').getBoundingClientRect()
  return bar.bottom <= 0
})
console.log('fully out of the way when hidden:', covered)
await b.close()
