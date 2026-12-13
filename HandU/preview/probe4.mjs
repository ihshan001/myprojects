import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const b=await chromium.launch({executablePath:await sparticuz.executablePath(),args:[...sparticuz.args,'--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote'],headless:true})
const p=await b.newPage({viewport:{width:390,height:844}})
await p.goto('http://127.0.0.1:4173/home',{waitUntil:'networkidle'})
console.log(await p.evaluate(()=>{
  const f=document.querySelector('.h-finale')
  const img=f.querySelector('img')
  return JSON.stringify({img:img&&img.getAttribute('src'), opacity:img&&getComputedStyle(img).opacity,
   z:getComputedStyle(img).zIndex, afterZ:getComputedStyle(f,'::after').zIndex,
   fBg:getComputedStyle(f).backgroundColor, iso:getComputedStyle(f).isolation,
   parentIsolation:getComputedStyle(f.parentElement).isolation,
   sections:[...document.querySelectorAll('.h-home > *')].slice(-4).map(s=>s.className)})
}))
await b.close()
