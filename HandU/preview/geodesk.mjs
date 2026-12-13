import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const b = await chromium.launch({ executablePath: await sparticuz.executablePath(), args:[...sparticuz.args,'--no-sandbox','--disable-gpu','--no-dev-shm-usage','--no-zygote'], headless:true })
const p = await b.newPage({ viewport:{width:1440,height:900} })
p.on('pageerror', e => console.log('PAGEERROR', e.message))
await p.goto('http://127.0.0.1:4173/home',{waitUntil:'networkidle'})
await p.waitForTimeout(900)
console.log('desktop classes:', await p.evaluate(() => document.querySelector('#app').className))
await p.screenshot({ path: 'preview/desk-home.png' })
await b.close()
