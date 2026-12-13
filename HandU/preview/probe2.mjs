import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const b=await chromium.launch({executablePath:await sparticuz.executablePath(),args:[...sparticuz.args,'--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote'],headless:true})
const p=await b.newPage({viewport:{width:390,height:844}})
await p.goto('http://127.0.0.1:4173/home',{waitUntil:'networkidle'})
await p.waitForTimeout(1500)
console.log(JSON.stringify(await p.evaluate(()=>{
  const top=document.querySelector('.h-top')
  return {
    scrollW: document.querySelector('.screen-scroll')?.scrollWidth,
    topRect: top.getBoundingClientRect().toJSON(),
    children: [...top.children].map(c=>({cls:c.className, r:c.getBoundingClientRect().toJSON(), fs:getComputedStyle(c).fontSize})),
    logo: (()=>{const l=document.querySelector('.h-logo .brand'); const s=l?.querySelector('span'); return {brand:l?.getBoundingClientRect().toJSON(), span:s?.getBoundingClientRect().toJSON(), fsz:s&&getComputedStyle(s).fontSize, ff:s&&getComputedStyle(s).fontFamily}})(),
  }
}),null,1))
await b.close()
