import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const b=await chromium.launch({executablePath:await sparticuz.executablePath(),args:[...sparticuz.args,'--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote'],headless:true})
const p=await b.newPage({viewport:{width:1440,height:1000}})
await p.goto('http://127.0.0.1:4173/home',{waitUntil:'networkidle'})
for (const brand of ['default','emerald']) {
  await p.evaluate(x=> x==='default'? document.documentElement.removeAttribute('data-brand') : document.documentElement.setAttribute('data-brand',x), brand)
  await p.waitForTimeout(120)
  console.log(brand, await p.evaluate(()=>{
    const g=(s,prop='color')=>{const n=document.querySelector(s); return n? getComputedStyle(n)[prop]:'—'}
    return JSON.stringify({
      accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
      eyebrow: g('.d-eyebrow.is-dark'),
      em: g('.d-hero h1 em'),
      ctaFill: g('.d-header .btn-1','backgroundImage').slice(0,80),
      motif: getComputedStyle(document.documentElement).getPropertyValue('--motif').slice(-60)
    })
  }))
}
await b.close()
