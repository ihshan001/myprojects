import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const browser = await chromium.launch({ executablePath: await sparticuz.executablePath(),
  args: [...sparticuz.args,'--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote'], headless: true })
const shots=[['/home','home'],['/book/classic-umrah','booking'],['/package/classic-umrah','packagedetail']]
for (const [route,name] of shots) {
  const p = await browser.newPage({ viewport:{width:386,height:556}, deviceScaleFactor:2 })
  await p.goto('http://127.0.0.1:4173'+route, { waitUntil:'networkidle' })
  await p.waitForTimeout(1200)
  await p.screenshot({ path:`preview/screen-${name}.png` })
  await p.close()
}
await browser.close()
console.log('captured')
