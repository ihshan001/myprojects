#!/usr/bin/env node
// Bulk file manager regression tests; disposable local project and account only.
'use strict';
const assert = require('assert/strict');
const path = require('path');
const fs = require('fs/promises');
const puppeteer = require('puppeteer');
const auth = require('./test-auth');
const BASE = process.env.GITDOCK_URL || 'http://127.0.0.1:3000';
let token, slug, browser, page, passed=0, failed=0;
const failures=[];
async function api(url, body, method=body===undefined?'GET':'POST') {
 const r=await fetch(BASE+url,{method,headers:{'content-type':'application/json','x-gitdock-session':token},body:body===undefined?undefined:JSON.stringify(body)});
 const d=await r.json();if(!r.ok)throw Object.assign(new Error(d.error||r.status),{status:r.status});return d;
}
const url=()=>'/api/projects/'+slug;
const read=p=>api(url()+'/file?path='+encodeURIComponent(p));
const transfer=(mode,paths,destination)=>api(url()+'/bulk-transfer',{mode,paths,destination});
async function check(name,fn){try{await fn();passed++;console.log('PASS '+name)}catch(e){failed++;failures.push(name+': '+e.message);console.log('FAIL '+name+': '+e.message);if(page)await page.evaluate(()=>{const d=document.querySelector('#dlg');if(d.open)d.close()}).catch(()=>{})}}
async function absent(p){await assert.rejects(()=>read(p))}
async function refresh(){await page.waitForFunction(()=>!bulkBusy);await page.evaluate(async()=>{S.tab='files';S.dirsAll=true;await refreshAll()});await page.waitForSelector('#tree .n')}
async function select(p){await page.waitForSelector('[data-chk]');await page.evaluate(rel=>{const c=[...document.querySelectorAll('[data-chk]')].find(x=>x.dataset.chk===rel);if(!c)throw Error('checkbox missing: '+rel);c.click()},p);await page.waitForFunction(rel=>S.sel.has(rel),{},p)}
(async()=>{
 auth.ensureTestUser();token=(await auth.signIn()).token;
 try {
  const made=await api('/api/projects',{name:'bulk-test-'+Date.now().toString(36),template:'static'});slug=made.slug;
  for(const [p,text] of Object.entries({'source/nested/hello.txt':'nested contents','loose.txt':'standalone','destination/keep.txt':'untouched','other/loose.txt':'conflicting name','ui-folder/deep/a.txt':'UI nested','ui-file.txt':'UI file','unicode/hello space λ.txt':'Unicode proof'})) await api(url()+'/file?path='+encodeURIComponent(p),{content:text},'PUT');
  await check('copy mixed files/folders preserves originals and nested contents, commits once',async()=>{
   const before=(await api(url()+'/history')).commits.length;
   const r=await transfer('copy',['source','source/nested/hello.txt','loose.txt'],'copies');
   assert.equal(r.count,2);assert.equal(r.commit.committed,true);assert.equal((await api(url()+'/history')).commits.length,before+1);
   assert.equal((await read('copies/source/nested/hello.txt')).content,'nested contents');assert.equal((await read('source/nested/hello.txt')).content,'nested contents');assert.equal((await read('copies/loose.txt')).content,'standalone');
  });
  await check('move mixed items into an existing folder preserves unrelated files',async()=>{
   const r=await transfer('move',['copies/source','copies/loose.txt'],'destination');assert.equal(r.count,2);await absent('copies/source/nested/hello.txt');await absent('copies/loose.txt');assert.equal((await read('destination/source/nested/hello.txt')).content,'nested contents');assert.equal((await read('destination/keep.txt')).content,'untouched');
  });
  await check('one name collision refuses the whole operation before changing any item',async()=>{
   await assert.rejects(()=>transfer('move',['unicode','loose.txt'],'destination'),e=>e.status===409);
   assert.equal((await read('unicode/hello space λ.txt')).content,'Unicode proof');await absent('destination/unicode/hello space λ.txt');assert.equal((await read('loose.txt')).content,'standalone');
  });
  await check('same basename selected from different folders is refused',async()=>{
   await assert.rejects(()=>transfer('copy',['loose.txt','other/loose.txt'],'collision-test'),e=>e.status===409);await absent('collision-test/loose.txt');
  });
  await check('self-nesting, root selection, metadata and traversal are refused',async()=>{
   for(const body of [ ['copy',['source'],'source/child'], ['move',['.'],'outside'], ['copy',['.git'],'backup'], ['move',['loose.txt'],'../escape'], ['copy',['../escape'],'x'], ['copy',['loose.txt'],'.git/new'] ])await assert.rejects(()=>transfer(...body));
   assert.equal((await read('loose.txt')).content,'standalone');
  });
  await check('symbolic links cannot be traversed or copied',async()=>{
   const root=path.join(auth.ROOT,'data/projects',slug);await fs.symlink('/tmp',path.join(root,'linked'));
   try {await assert.rejects(()=>transfer('copy',['linked'],'symlink-copy'));await assert.rejects(()=>transfer('move',['loose.txt'],'linked'));}finally{await fs.unlink(path.join(root,'linked'))}
  });
  await check('root destination and names containing spaces/Unicode work',async()=>{
   const r=await transfer('copy',['unicode/hello space λ.txt'],'');assert.equal(r.destination,'');assert.equal((await read('hello space λ.txt')).content,'Unicode proof');
  });
  await check('bulk transfer requires authentication',async()=>{
   const r=await fetch(BASE+url()+'/bulk-transfer',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'move',paths:['loose.txt'],destination:'unauth'})});assert.equal(r.status,401);
  });
  browser=await puppeteer.launch({headless:true,args:['--no-sandbox']});page=await browser.newPage();await page.setViewport({width:1280,height:900});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(BASE+'/?t='+encodeURIComponent(token),{waitUntil:'networkidle2'});await page.evaluate(s=>openProject(s),slug);await refresh();
  await check('Select shows checkboxes on folders and files and enables bulk controls',async()=>{
   await page.click('#btnSelMode');await page.waitForSelector('[data-dir="ui-folder"] [data-chk]');
   assert.equal(await page.$eval('#btnMoveSel',e=>e.disabled),true);await select('ui-folder');
   await page.waitForFunction(()=>document.querySelector('[data-chk="ui-folder/deep/a.txt"]')?.disabled);
   const child=await page.$eval('[data-chk="ui-folder/deep/a.txt"]',e=>({checked:e.checked,disabled:e.disabled}));assert.deepEqual(child,{checked:true,disabled:true});
   await select('ui-file.txt');assert.equal(await page.$eval('#btnCopySel',e=>e.disabled),false);assert.equal(await page.$eval('#selectionCount',e=>e.textContent),'2 selected');
  });
  await check('cancelling Copy keeps the selection and makes no changes',async()=>{
   await page.click('#btnCopySel');await page.waitForSelector('#transferDestination',{visible:true});await page.click('#dlgNo');assert.equal(await page.evaluate(()=>S.sel.size),2);await absent('ui-output/ui-file.txt');
  });
  await check('UI copies selected folders and files into a new nested destination',async()=>{
   await page.click('#btnCopySel');await page.waitForSelector('#transferNewFolder',{visible:true});await page.type('#transferNewFolder','ui-output/nested');await page.click('#dlgYes');await page.waitForFunction(()=>!S.selectMode);
   assert.equal((await read('ui-output/nested/ui-folder/deep/a.txt')).content,'UI nested');assert.equal((await read('ui-output/nested/ui-file.txt')).content,'UI file');assert.equal((await read('ui-file.txt')).content,'UI file');await refresh();
  });
  await check('UI moves selected folders/files into an existing destination',async()=>{
   await page.click('#btnSelMode');await select('ui-folder');await select('ui-file.txt');await page.click('#btnMoveSel');await page.waitForSelector('#transferDestination',{visible:true});await page.select('#transferDestination','destination');await page.click('#dlgYes');await page.waitForFunction(()=>!S.selectMode);
   assert.equal((await read('destination/ui-folder/deep/a.txt')).content,'UI nested');await absent('ui-file.txt');await absent('ui-folder/deep/a.txt');await refresh();
  });
  await check('bulk Delete removes selected files/folders, not their siblings',async()=>{
   await page.click('#btnSelMode');await select('ui-output');await select('hello space λ.txt');await page.click('#btnDelSel');await page.waitForSelector('#dlgYes',{visible:true});await page.click('#dlgYes');await page.waitForFunction(()=>!S.selectMode);
   await absent('ui-output/nested/ui-file.txt');await absent('hello space λ.txt');assert.equal((await read('destination/keep.txt')).content,'untouched');await refresh();
  });
  await check('Select all, Clear, Done and narrow-screen bulk controls work',async()=>{
   await page.setViewport({width:390,height:640});await page.click('#btnSelMode');await page.click('#btnSelectAll');assert.ok(await page.evaluate(()=>S.sel.size>0),'Select all did not select anything');await page.click('#btnSelectNone');assert.equal(await page.evaluate(()=>S.sel.size),0);
   const fit=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,wide:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+2}).slice(0,8).map(e=>e.id||e.className)}));assert.ok(fit.scroll<=fit.width+2,JSON.stringify(fit));
   await page.click('#btnSelMode');assert.equal(await page.$eval('#selectionBar',e=>getComputedStyle(e).display),'none');assert.equal(errors.length,0,errors.join('; '));
  });
 }finally{if(browser)await browser.close();if(slug)await api(url(),undefined,'DELETE');auth.removeTestUser()}
 console.log(`RESULT ${passed}/${passed+failed} bulk-operation checks passed`);if(failures.length)console.log(failures.join('\n'));process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
