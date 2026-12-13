import { chromium } from 'playwright-core'
import sparticuz from '@sparticuz/chromium'
const b=await chromium.launch({executablePath:await sparticuz.executablePath(),args:[...sparticuz.args,'--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote'],headless:true})
const p=await b.newPage({viewport:{width:390,height:844}})
p.on('pageerror',e=>console.log('ERR',e.message))
await p.goto('http://127.0.0.1:4173/home',{waitUntil:'networkidle'})
const sel=process.argv[2]||'.h-top'
console.log(JSON.stringify(await p.evaluate(s=>{
  const n=document.querySelector(s); if(!n) return 'missing'
  const c=getComputedStyle(n); const o={}
  for(const k of ['position','zIndex','backgroundColor','backgroundImage','color','opacity','isolation','mixBlendMode','filter','borderBottomColor','height','top','transform']) o[k]=c[k]
  o.rect=n.getBoundingClientRect().toJSON()
  return o
},sel),null,1))
await b.close()
