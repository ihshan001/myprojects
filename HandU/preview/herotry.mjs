import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const b = await chromium.launch({ executablePath: await sparticuz.executablePath(),
  args:[...sparticuz.args,'--no-sandbox','--disable-gpu'], headless:true })
const p = await b.newPage({ viewport:{width:386,height:556}, deviceScaleFactor:2 })
await p.goto('http://127.0.0.1:4173/home', { waitUntil:'networkidle' }); await p.waitForTimeout(1400)
const variants = [['286','27'],['262','27'],['262','30'],['240','30']]
for (const [bottom, size] of variants) {
  await p.evaluate(([bt,sz])=>{
    const u = 386/352
    const c=document.querySelector('.h-hero-copy')
    c.style.bottom = (bt*u)+'px'
    const h1=c.querySelector('h1'); h1.style.fontSize=(sz*u)+'px'
  }, [bottom,size])
  await p.waitForTimeout(200)
  await p.screenshot({ path:`/tmp/hv-${bottom}-${size}.png`, clip:{x:0,y:0,width:386,height:556} })
}
await b.close()
