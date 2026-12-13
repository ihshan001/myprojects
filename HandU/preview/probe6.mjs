import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const b=await chromium.launch({executablePath:await sparticuz.executablePath(),args:[...sparticuz.args,'--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote'],headless:true})
const p=await b.newPage({viewport:{width:390,height:844}})
await p.goto('http://127.0.0.1:4173/home',{waitUntil:'networkidle'})
console.log(await p.evaluate(()=>{
  const c=document.querySelector('.h-credentials')
  const s=getComputedStyle(c)
  const r=c.getBoundingClientRect()
  return JSON.stringify({bg:s.backgroundColor, border:s.borderTopColor, radius:s.borderRadius,
    rect:{top:r.top,left:r.left,width:r.width},
    cream:getComputedStyle(document.documentElement).getPropertyValue('--surface-cream'),
    sand3:getComputedStyle(document.documentElement).getPropertyValue('--sand-3')})
}))
await b.close()
