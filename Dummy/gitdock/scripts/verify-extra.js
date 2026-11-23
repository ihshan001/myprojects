#!/usr/bin/env node
// Additional regression tests. Local disposable project only; no remote writes or screenshots.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const puppeteer = require('puppeteer');
const auth = require('./test-auth');
const BASE = process.env.GITDOCK_URL || 'http://127.0.0.1:3000';
let token, slug, browser, page, pass=0, fail=0;
const failures=[];
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'gitdock-verify-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function assert(v,m){if(!v)throw new Error(m)}
async function check(name,fn){try{await fn();pass++;console.log('PASS '+name)}catch(e){fail++;failures.push(name+': '+e.message);console.log('FAIL '+name+': '+e.message);if(page)await page.evaluate(()=>{const d=document.querySelector('#dlg');if(d?.open)d.close()}).catch(()=>{})}}
async function request(url,options={}){return fetch(BASE+url,{...options,headers:{'x-gitdock-session':token,...options.headers}})}
async function api(url,body,method=body===undefined?'GET':'POST'){const r=await request(url,{method,headers:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(`${r.status}: ${d.error}`);return d}
const projectUrl=()=>'/api/projects/'+slug;
function batch(entries,data=Buffer.alloc(0)){const m=Buffer.from(JSON.stringify(entries)), h=Buffer.alloc(4);h.writeUInt32BE(m.length);return Buffer.concat([h,m,data])}
async function sendBatch(buf){return request(projectUrl()+'/upload-batch',{method:'POST',body:buf})}
function fixture(name,method){const dest=path.join(temp,name);execFileSync('python3',['-c',`import zipfile,sys\nwith zipfile.ZipFile(sys.argv[1],'w',compression=int(sys.argv[2])) as z:\n z.writestr('site/index.html','<h1>ZIP verified</h1>')\n z.writestr('site/assets/hello.txt','hello zip')\n z.writestr('site/.env','DO_NOT_IMPORT=secret')\n z.writestr('site/node_modules/skip.js','ignored')\n`,dest,String(method)]);return fs.readFileSync(dest)}
async function decode(buf){return page.evaluate(async b=>{try{const f=new File([Uint8Array.from(atob(b),x=>x.charCodeAt(0))],'test.zip');const list=await unzipInBrowser(f);return {ok:true,files:await Promise.all(list.map(async x=>({path:x.rel,text:await x.file.text()})))} }catch(e){return {ok:false,error:e.message}}},buf.toString('base64'))}
async function startUpload(rel){await page.evaluate(p=>{window.verifyUpload=uploadFiles([{rel:p,file:new File(['retry proof'],p.split('/').pop())}])},rel);await page.waitForSelector('#uploadBranch',{visible:true});await page.click('#dlgYes');await page.waitForSelector('#uploadLocation',{visible:true})}
(async()=>{
 auth.ensureTestUser(); token=(await auth.signIn()).token;
 try {
  const made=await api('/api/projects',{name:'verify-extra-'+Date.now().toString(36),template:'static'});slug=made.slug;
  for(let i=0;i<80;i++){const r=await request(projectUrl());if(r.ok)break;await sleep(100)}
  browser=await puppeteer.launch({headless:true,args:['--no-sandbox']}); page=await browser.newPage();await page.setViewport({width:1280,height:900});
  const errors=[];page.on('pageerror',e=>errors.push(e.stack || e.message));
  await page.goto(BASE+'/?t='+encodeURIComponent(token),{waitUntil:'networkidle2'});await page.evaluate(s=>openProject(s),slug);await page.waitForSelector('#tree .n');
  await check('batch preserves binary bytes and zero-length files',async()=>{const bytes=Buffer.from([0,1,127,128,255]);const r=await sendBatch(batch([{path:'binary.bin',size:5},{path:'empty.txt',size:0}],bytes));assert(r.ok,'valid batch rejected');const raw=await request(projectUrl()+'/raw?path=binary.bin');assert(Buffer.from(await raw.arrayBuffer()).equals(bytes),'binary bytes changed')});
  await check('invalid batch sizes are rejected before writing any entry',async()=>{const r=await sendBatch(batch([{path:'must-not-exist.txt',size:1},{path:'bad-size.txt',size:20}],Buffer.from('x')));assert(r.status===400,'expected 400');const t=await api(projectUrl()+'/tree');assert(!JSON.stringify(t).includes('must-not-exist'),'partial write before validation')});
  await check('duplicate paths and ignored directories are refused in batches',async()=>{for(const entries of [[{path:'dup.txt',size:1},{path:'./dup.txt',size:1}],[{path:'node_modules/no.txt',size:2}]]){const r=await sendBatch(batch(entries,Buffer.from('xx')));assert(r.status===400,'expected invalid batch refusal')}});
  await check('malformed and oversized manifests are refused',async()=>{for(const buf of [Buffer.from([1]),batch([],Buffer.alloc(0)),Buffer.from([0,5,0,0])]){const r=await sendBatch(buf);assert(r.status===400,'expected 400')}});
  await check('batch upload requires a session',async()=>{const r=await fetch(BASE+projectUrl()+'/upload-batch',{method:'POST',body:batch([{path:'unauth.txt',size:1}],Buffer.from('x'))});assert(r.status===401,'unauthenticated upload accepted')});
  const stored=fixture('stored.zip',0),deflated=fixture('deflated.zip',8);
  await check('stored ZIP extracts nested files and filters secrets/dependencies',async()=>{const d=await decode(stored);assert(d.ok, d.error);assert(d.files.length===2,'ignored entries were not filtered');assert(d.files.some(f=>f.path==='site/assets/hello.txt'&&f.text==='hello zip'),'nested content missing')});
  await check('deflated ZIP extracts the correct contents',async()=>{const d=await decode(deflated);assert(d.ok,d.error);assert(d.files[0].text==='<h1>ZIP verified</h1>','ZIP content differs')});
  await check('a corrupt ZIP central directory is rejected, not treated as an empty upload',async()=>{const b=Buffer.from(stored);const off=b.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));b[off]=0;const d=await decode(b);assert(!d.ok,'corrupt directory silently accepted')});
  await check('a ZIP with a checksum mismatch is rejected',async()=>{const b=Buffer.from(stored);const off=b.indexOf(Buffer.from('ZIP verified'));b[off]=88;const d=await decode(b);assert(!d.ok,'corrupted file silently accepted')});
  await check('ZIP picker completes branch and folder flow and uploads nested files',async()=>{const input=await page.$('#fZip');await input.uploadFile(path.join(temp,'deflated.zip'));await page.waitForSelector('#uploadBranch',{visible:true});await page.click('#dlgYes');await page.waitForSelector('#uploadLocation',{visible:true});await page.click('#dlgYes');await page.waitForFunction(()=>!uploadBusy);const f=await api(projectUrl()+'/file?path=site/assets/hello.txt');assert(f.content==='hello zip','ZIP upload not persisted')});
  await check('file picker uploads multiple files',async()=>{const a=path.join(temp,'picker-a.txt'),b=path.join(temp,'picker-b.txt');fs.writeFileSync(a,'alpha');fs.writeFileSync(b,'beta');await (await page.$('#fFiles')).uploadFile(a,b);await page.waitForSelector('#uploadBranch',{visible:true});await page.click('#dlgYes');await page.waitForSelector('#uploadLocation',{visible:true});await page.click('#dlgYes');await page.waitForFunction(()=>!uploadBusy);assert((await api(projectUrl()+'/file?path=picker-b.txt')).content==='beta','picker upload failed')});
  await check('folder picker preserves the folder and nested paths',async()=>{
    const dir=path.join(temp,'picked-folder');fs.mkdirSync(path.join(dir,'nested'),{recursive:true});fs.writeFileSync(path.join(dir,'nested','folder.txt'),'folder contents');
    await (await page.$('#fFolder')).uploadFile(dir);
    await page.waitForSelector('#uploadBranch',{visible:true});await page.click('#dlgYes');await page.waitForSelector('#uploadLocation',{visible:true});await page.click('#dlgYes');await page.waitForFunction(()=>!uploadBusy);
    assert((await api(projectUrl()+'/file?path=picked-folder/nested/folder.txt')).content==='folder contents','folder structure lost');
  });
  await check('drag-and-drop of a file follows the same branch and destination flow',async()=>{
    await page.evaluate(()=>{const data=new DataTransfer();data.items.add(new File(['dropped content'],'dropped.txt'));document.querySelector('#drop').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:data}));});
    await page.waitForSelector('#uploadBranch',{visible:true});await page.click('#dlgYes');await page.waitForSelector('#uploadLocation',{visible:true});await page.click('#dlgYes');await page.waitForFunction(()=>!uploadBusy);
    assert((await api(projectUrl()+'/file?path=dropped.txt')).content==='dropped content','drop failed');
  });
  await check('encrypted and unsafe-path ZIPs are rejected with an explanation',async()=>{
    const encrypted=Buffer.from(stored);const off=encrypted.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));encrypted.writeUInt16LE(1,off+8);const e=await decode(encrypted);assert(!e.ok&&/password/i.test(e.error),'encrypted archive not explained');
    const dest=path.join(temp,'unsafe.zip');execFileSync('python3',['-c',"import zipfile,sys; z=zipfile.ZipFile(sys.argv[1],'w'); z.writestr('../outside.txt','escape'); z.close()",dest]);const u=await decode(fs.readFileSync(dest));assert(!u.ok&&/unsafe/i.test(u.error),'unsafe archive path accepted');
  });
  await check('combined upload queues files and multiple folders, then uploads in one commit',async()=>{
    const loose=path.join(temp,'mixed-loose.txt');fs.writeFileSync(loose,'loose content');
    const folders=['mixed-one','mixed-two'];for(const name of folders){fs.mkdirSync(path.join(temp,name,'nested'),{recursive:true});fs.writeFileSync(path.join(temp,name,'nested','inside.txt'),name);}
    let requests=0;const observe=req=>{if(/\/upload(?:-batch|\?)/.test(req.url()))requests++};page.on('request',observe);
    try {
      await page.click('#pickTogether');await page.waitForSelector('#mixedFiles');
      await (await page.$('#mixedFiles')).uploadFile(loose);
      await page.waitForFunction(()=>document.querySelectorAll('[data-remove-queued]').length===1);
      for(let i=0;i<folders.length;i++) {await (await page.$('#mixedFolder')).uploadFile(path.join(temp,folders[i]));await page.waitForFunction(n=>document.querySelectorAll('[data-remove-queued]').length===n,{},i+2);}
      assert(requests===0,'files sent before branch/destination confirmation');
      await (await page.$('#mixedFiles')).uploadFile(loose);
      await page.waitForFunction(()=>[...document.querySelectorAll('.toast')].some(e=>e.textContent.includes('Already in this upload')));
      assert(await page.$$eval('[data-remove-queued]',els=>els.length)===3,'duplicate queued');
      const before=(await api(projectUrl()+'/history')).commits.length;
      await page.click('#mixedContinue');await page.waitForSelector('#uploadBranch',{visible:true});await page.click('#dlgYes');await page.waitForSelector('#uploadLocation',{visible:true});await page.select('#uploadLocation','new');await page.type('#uploadFolderName','mixed-destination');await page.click('#dlgYes');await page.waitForFunction(()=>!uploadBusy);
      for(const name of folders)assert((await api(projectUrl()+'/file?path=mixed-destination/'+name+'/nested/inside.txt')).content===name,'nested file missing');
      assert((await api(projectUrl()+'/file?path=mixed-destination/mixed-loose.txt')).content==='loose content','loose file missing');
      assert((await api(projectUrl()+'/history')).commits.length===before+1,'combined upload did not create exactly one commit');
    }finally{page.off('request',observe)}
  });
  await check('combined queue supports removal, Clear and Cancel without uploading',async()=>{
    let requests=0;const observe=req=>{if(/\/upload(?:-batch|\?)/.test(req.url()))requests++};page.on('request',observe);
    try{
      await page.setViewport({width:390,height:640});await page.click('#pickTogether');
      const files=[path.join(temp,'mixed-loose.txt'),path.join(temp,'picker-a.txt')];await (await page.$('#mixedFiles')).uploadFile(...files);await page.waitForFunction(()=>document.querySelectorAll('[data-remove-queued]').length===2);
      await page.click('[data-remove-queued="0"]');assert(await page.$$eval('[data-remove-queued]',els=>els.length)===1,'Remove failed');
      await page.click('#mixedClear');assert(await page.$eval('#mixedContinue',e=>e.disabled),'empty queue can continue');
      await (await page.$('#mixedFiles')).uploadFile(files[0]);await page.waitForFunction(()=>document.querySelectorAll('[data-remove-queued]').length===1);
      const width=await page.$eval('#dlg',e=>e.getBoundingClientRect().width);assert(width<=390,'queue overflows phone');await page.click('#mixedCancel');assert(requests===0,'Cancel sent data');
    }finally{page.off('request',observe);await page.setViewport({width:1280,height:900})}
  });
  await check('mixed drop includes directory entries and fallback loose files together',async()=>{
    await page.evaluate(()=>{
      const nested={isFile:true,name:'child.txt',file:ok=>ok(new File(['nested drop'],'child.txt'))};
      const folder={isDirectory:true,name:'mixed-drop-folder',createReader:()=>{let sent=false;return{readEntries:ok=>{const batch=sent?[]:[nested];sent=true;queueMicrotask(()=>ok(batch));}}}};
      // Folder APIs can be unavailable for individual items: the fallback must not drop those files.
      const ev=new Event('drop',{bubbles:true,cancelable:true});Object.defineProperty(ev,'dataTransfer',{value:{items:[{kind:'file',webkitGetAsEntry:()=>folder},{kind:'file',webkitGetAsEntry:()=>null,getAsFile:()=>new File(['fallback drop'],'mixed-drop-file.txt')} ]}});document.querySelector('#drop').dispatchEvent(ev);
    });
    await page.waitForSelector('#uploadBranch',{visible:true});await page.click('#dlgYes');await page.waitForSelector('#uploadLocation',{visible:true});await page.click('#dlgYes');await page.waitForFunction(()=>!uploadBusy);
    assert((await api(projectUrl()+'/file?path=mixed-drop-folder/child.txt')).content==='nested drop','folder dropped');assert((await api(projectUrl()+'/file?path=mixed-drop-file.txt')).content==='fallback drop','fallback file dropped');
  });
  await check('cancelling folder selection sends no files and unlocks upload',async()=>{await startUpload('cancel-stage-two.txt');await page.click('#dlgNo');await page.evaluate(()=>window.verifyUpload);const t=await api(projectUrl()+'/tree');assert(!JSON.stringify(t).includes('cancel-stage-two'),'cancel sent files');assert(await page.evaluate(()=>!uploadBusy),'upload lock stuck')});
  await check('interrupted upload reports failure, unlocks, and can be retried',async()=>{await page.setRequestInterception(true);const intercept=req=>req.url().includes('/upload?')?req.abort('failed'):req.continue();page.on('request',intercept);try{await startUpload('retry-proof.txt');await page.click('#dlgYes');await page.evaluate(()=>window.verifyUpload);const text=await page.$eval('#upStat',el=>el.textContent);assert(/Upload stopped/.test(text),'no failure explanation');assert(await page.evaluate(()=>!uploadBusy),'upload lock stuck')}finally{page.off('request',intercept);await page.setRequestInterception(false)}await startUpload('retry-proof.txt');await page.click('#dlgYes');await page.evaluate(()=>window.verifyUpload);assert((await api(projectUrl()+'/file?path=retry-proof.txt')).content==='retry proof','retry did not persist')});
  await check('filtered Actions runs the filtered item (Settings), not the first action',async()=>{await page.click('#btnPalette');await page.type('#palQ','Settings');await page.click('#palList .it');await page.waitForSelector('#btnTokClear',{visible:true});await page.keyboard.press('Escape')});
  await check('navigation icons and sidebar remain present in both themes at 6 viewports',async()=>{for(const light of [false,true])for(const [w,h] of [[320,640],[390,640],[844,390],[980,700],[1024,600],[1440,900]]){await page.setViewport({width:w,height:h});await page.evaluate(v=>document.body.classList.toggle('light',v),light);await page.evaluate(async()=>{S.tab='files';await renderTab()});const r=await page.evaluate(()=>{const nav=document.querySelector('#launcher');return{shown:getComputedStyle(nav).display!=='none',overflow:document.documentElement.scrollWidth-innerWidth,bad:[...document.querySelectorAll('#launcher .launch,#tabs .tab')].filter(el=>{const svg=el.querySelector('svg');return !svg||!svg.children.length||svg.getBoundingClientRect().width<12}).length}});assert(r.shown&&!r.bad,JSON.stringify({w,h,light,...r}));assert(r.overflow<=2,`horizontal overflow ${w}x${h}: ${r.overflow}`)}await page.setViewport({width:1280,height:900})});
  await check('all 11 tabs render in both themes without uncaught errors',async()=>{for(const light of [false,true]){await page.evaluate(v=>document.body.classList.toggle('light',v),light);for(const tab of ['files','branches','prs','history','previews','db','env','github','setup','logs','how']){await page.evaluate(async t=>{S.tab=t;await renderTab()},tab);const text=await page.$eval('#content',e=>e.textContent.trim());assert(text.length>10,'blank tab '+tab)}}assert(!errors.length,errors.join('; '))});
  const settings=await api('/api/settings');console.log('External GitHub verification: '+(settings.githubTokenSet?'token configured; no remote writes performed':'no GitHub token configured; private GitHub/PR lifecycle not testable'));
 }finally{if(browser)await browser.close();if(slug){const r=await request(projectUrl(),{method:'DELETE'});if(!r.ok){fail++;failures.push('cleanup failed '+r.status)}}auth.removeTestUser();fs.rmSync(temp,{recursive:true,force:true})}
 console.log(`RESULT ${pass}/${pass+fail} extra checks passed`);if(failures.length)console.log(failures.join('\n'));process.exitCode=fail?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
