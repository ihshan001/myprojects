import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const b=await chromium.launch({executablePath:await sparticuz.executablePath(),args:[...sparticuz.args,'--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote'],headless:true})
const p=await b.newPage({viewport:{width:390,height:844}})
await p.goto('http://127.0.0.1:4173/home',{waitUntil:'networkidle'})
await p.evaluate(async()=>{const s=document.querySelector('.screen-scroll'); s.scrollTop=1000; await new Promise(r=>setTimeout(r,200))})
console.log(await p.evaluate(()=>{
  const c=document.querySelector('.h-credentials')
  const r=c.getBoundingClientRect()
  const el=document.elementFromPoint(r.left+8, r.top+8)
  return JSON.stringify({bg:getComputedStyle(c).backgroundColor, cream:getComputedStyle(c).getPropertyValue('--surface-cream').trim(),
   at: el && (el.className||el.tagName), chains: (()=>{let n=c, out=[]; while(n && out.length<4){out.push(getComputedStyle(n).backgroundColor); n=n.parentElement} return out})()})
}))
await b.close()
