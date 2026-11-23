#!/usr/bin/env node
// Isolated integration test: real local Git/files/browser; mocked GitHub identity/permissions.
// Never reads production credentials, alters production projects, or writes to GitHub.
'use strict';
const fs=require('fs/promises'), path=require('path'), os=require('os');
const {spawn,execFileSync}=require('child_process');
const assert=require('assert/strict');
const puppeteer=require('puppeteer');
const ROOT=path.join(__dirname,'..');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let temp,server,browser,token;let passed=0,failed=0;let logs='';
const port=Number(process.env.REPO_COPY_TEST_PORT||3017),BASE='http://127.0.0.1:'+port;
async function api(url,body,method=body===undefined?'GET':'POST'){const r=await fetch(BASE+url,{method,headers:{'content-type':'application/json',...(token?{'x-gitdock-session':token}:{})},body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Object.assign(new Error(d.error||r.status),{status:r.status});return d}
async function check(name,fn){try{await fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.log('FAIL '+name+': '+e.message)}}
const git=(dir,args)=>execFileSync('git',args,{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
(async()=>{
 temp=await fs.mkdtemp(path.join(os.tmpdir(),'gitdock-repocopy-'));
 try{
  await fs.cp(path.join(ROOT,'app'),path.join(temp,'app'),{recursive:true});
  const fixture=path.join(temp,'fixture');await fs.mkdir(fixture);git(fixture,['init','-q','-b','main']);git(fixture,['config','user.name','Test']);git(fixture,['config','user.email','test@example.com']);await fs.writeFile(path.join(fixture,'README.md'),'Destination clone');git(fixture,['add','.']);git(fixture,['commit','-qm','initial']);
  const mock=path.join(temp,'github-mock.js');
  await fs.writeFile(mock,`const cp=require('child_process');const original=global.fetch;
const repos=['owner/a','owner/b','owner/c','someone/other','organization/team','owner/archived','owner/readonly'].map(full=>({full_name:full,name:full.split('/')[1],owner:{login:full.split('/')[0],type:full.startsWith('organization/')?'Organization':'User'},default_branch:'main',permissions:{push:!full.endsWith('readonly')},archived:full.endsWith('archived')}));
global.fetch=async(url,opts={})=>{if(!String(url).startsWith('https://api.github.com'))return original(url,opts);const p=new URL(url).pathname;if(opts.method&&opts.method!=='GET')throw Error('REMOTE WRITE FORBIDDEN');let data=p==='/user'?{login:'owner',name:'Owner'}:p==='/user/repos'?repos:repos.find(r=>'/repos/'+r.full_name===p);return new Response(JSON.stringify(data||{message:'Not Found'}),{status:data?200:404,headers:{'content-type':'application/json'}})};
const spawn=cp.spawn;cp.spawn=(cmd,args,opts)=>{const copy=[...args];const index=copy.findIndex(a=>a==='https://github.com/owner/c.git');if(cmd==='git'&&copy.includes('clone')&&index>=0){copy[index]=${JSON.stringify(fixture)};const child=spawn(cmd,copy,opts);child.prependListener('close',code=>{if(code===0)cp.execFileSync('git',['remote','set-url','origin','https://github.com/owner/c.git'],{cwd:opts.cwd});});return child;}return spawn(cmd,args,opts);};`);
  execFileSync(process.execPath,[path.join(temp,'app/lib/auth.js'),'add-user','tester','--password','test-pass-1234','--role','owner']);
  server=spawn(process.execPath,['--require',mock,path.join(temp,'app/server.js')],{cwd:temp,env:{...process.env,GITDOCK_PORT:String(port),GITDOCK_SWEEP_MS:'5000'},stdio:['ignore','pipe','pipe']});server.stdout.on('data',b=>logs+=b);server.stderr.on('data',b=>logs+=b);
  for(let i=0;i<100;i++){try{const r=await fetch(BASE+'/api/health');if(r.ok)break}catch{}await sleep(100)}
  token=(await api('/api/auth/login',{name:'tester',password:'test-pass-1234'})).token;
  const source=(await api('/api/projects',{name:'source',template:'static'})).slug;
  const dest=(await api('/api/projects',{name:'destination',template:'static'})).slug;
  const other=(await api('/api/projects',{name:'foreign',template:'static'})).slug;
  const url='/api/projects/'+source;
  for(const [slug,full] of [[source,'owner/a'],[dest,'owner/b'],[other,'someone/other']])await api(`/api/projects/${slug}/git/remote`,{url:'https://github.com/'+full+'.git'});
  await api(url+'/file?path=assets/deep/example.txt',{content:'copied content'},'PUT');
  const sourceRoot=path.join(temp,'data/projects',source),destRoot=path.join(temp,'data/projects',dest);
  await fs.writeFile(path.join(sourceRoot,'assets/deep/.env'),'SECRET=do-not-copy');
  const copy=body=>api(url+'/repo-copy',{targetSlug:dest,paths:['assets'],branch:'main',destination:'imports',...body});
  await check('requires a connected GitHub token',async()=>{await assert.rejects(()=>api(url+'/repo-copy/options'),/token/i)});
  await api('/api/settings/token',{token:'test-token-not-real'});
  await check('lists only personal owned writable repositories, excluding source and archived repos',async()=>{const r=await api(url+'/repo-copy/options');assert.deepEqual(r.repos.map(x=>x.full),['owner/b','owner/c'])});
  await check('rejects another user’s destination even if browser request is forged',async()=>{await assert.rejects(()=>copy({targetSlug:other}),/belong|owned/i);assert.equal(git(destRoot,['branch','--show-current']),'main')});
  await check('rejects organization, foreign, archived and read-only destination preparations',async()=>{for(const repo of ['someone/other','organization/team','owner/archived','owner/readonly'])await assert.rejects(()=>api(url+'/repo-copy/prepare',{repo}))});
  await check('reuses an already-local destination instead of cloning again',async()=>{const r=await api(url+'/repo-copy/prepare',{repo:'owner/b'});assert.equal(r.slug,dest);assert.ok(!r.job)});
  await check('prepares an uncloned owned destination as a background job',async()=>{const r=await api(url+'/repo-copy/prepare',{repo:'owner/c'});assert.ok(r.job);let job;for(let i=0;i<100;i++){job=(await api(`/api/projects/${r.slug}/job?id=${r.job.id}`)).job;if(job.status==='done'||job.status==='failed')break;await sleep(100)}assert.equal(job.status,'done',job.note);assert.equal((await api(`/api/projects/${r.slug}/file?path=README.md`)).content,'Destination clone')});
  const before=git(sourceRoot,['rev-parse','HEAD']);
  await check('copies committed nested files, not ignored secrets, without changing source or pushing',async()=>{const r=await copy({});assert.equal(r.published,false);assert.equal(r.commit.committed,true);assert.equal(await fs.readFile(path.join(destRoot,'imports/assets/deep/example.txt'),'utf8'),'copied content');await assert.rejects(()=>fs.stat(path.join(destRoot,'imports/assets/deep/.env')));assert.equal(git(sourceRoot,['rev-parse','HEAD']),before);assert.equal(await fs.readFile(path.join(sourceRoot,'assets/deep/example.txt'),'utf8'),'copied content')});
  await check('rejects collisions and restores the prior branch after a failed new-branch copy',async()=>{await assert.rejects(()=>copy({newBranch:true,branch:'conflict-test',base:'main'}),/conflict/i);assert.equal(git(destRoot,['branch','--show-current']),'main');assert.ok(!git(destRoot,['branch','--list','conflict-test']))});
  await check('refuses dirty destination rather than committing unrelated work',async()=>{await fs.writeFile(path.join(destRoot,'unsaved.txt'),'keep me');try{await assert.rejects(()=>copy({destination:'dirty-copy'}),/outstanding|clean/i)}finally{await fs.unlink(path.join(destRoot,'unsaved.txt'))}});
  await check('new destination branch receives its own local commit for review',async()=>{const r=await copy({newBranch:true,branch:'review-copy',base:'main',destination:'review'});assert.equal(r.branch,'review-copy');assert.equal(git(destRoot,['branch','--show-current']),'review-copy');assert.equal(r.published,false)});
  await check('destination ignore rules cannot silently omit selected files',async()=>{
    const original=await fs.readFile(path.join(destRoot,'.gitignore'),'utf8');
    await api(`/api/projects/${dest}/file?path=.gitignore`,{content:original+'\nblocked-copy/\n'},'PUT');
    await assert.rejects(()=>copy({branch:'review-copy',destination:'blocked-copy'}),/ignores/i);
    await assert.rejects(()=>fs.stat(path.join(destRoot,'blocked-copy')));
  });
  await check('an empty destination repository receives its first local commit',async()=>{
    const empty=(await api('/api/projects',{name:'empty-destination',template:'static'})).slug;
    const dir=path.join(temp,'data/projects',empty);
    for(const item of await fs.readdir(dir))if(item!=='.gitdock')await fs.rm(path.join(dir,item),{recursive:true,force:true});
    git(dir,['init','-q','-b','main']);await fs.writeFile(path.join(dir,'.git/info/exclude'),'.gitdock/\n');git(dir,['remote','add','origin','https://github.com/owner/c.git']);
    const r=await copy({targetSlug:empty,destination:''});assert.equal(r.commit.committed,true);assert.equal(await fs.readFile(path.join(dir,'assets/deep/example.txt'),'utf8'),'copied content');
  });
  await check('source must also be owned by the connected user',async()=>{await api(url+'/git/remote',{url:'https://github.com/someone/other.git'});try{await assert.rejects(()=>api(url+'/repo-copy/options'),/belong|owned/i)}finally{await api(url+'/git/remote',{url:'https://github.com/owner/a.git'})}});
  await check('browser wizard selects repo, branch and folder, then offers destination review',async()=>{
    browser=await puppeteer.launch({headless:true,args:['--no-sandbox']});const page=await browser.newPage();await page.setViewport({width:1280,height:900});await page.goto(BASE+'/?t='+encodeURIComponent(token),{waitUntil:'networkidle2'});await page.evaluate(s=>openProject(s),source);await page.waitForSelector('#btnSelMode');await page.click('#btnSelMode');await page.waitForSelector('[data-chk="assets"]');await page.click('[data-chk="assets"]');await page.waitForFunction(()=>!document.querySelector('#btnRepoCopy').disabled);await page.click('#btnRepoCopy');await page.waitForSelector('#repoCopyRepo',{visible:true});await page.select('#repoCopyRepo','owner/b');await page.click('#dlgYes');await page.waitForSelector('#repoCopyBranch',{visible:true});await page.select('#repoCopyBranch','__new__');await page.type('#repoCopyNewBranch','ui-review');await page.type('#repoCopyFolder','ui-import');await page.click('#dlgYes');await page.waitForFunction(()=>document.querySelector('#dlg h3')?.textContent==='Copy ready to review');assert.match(await page.$eval('#dlg',e=>e.textContent),/Nothing has been pushed/);await page.click('#dlgYes');await page.waitForFunction(s=>S.slug===s,{},dest);assert.equal(await fs.readFile(path.join(destRoot,'ui-import/assets/deep/example.txt'),'utf8'),'copied content');assert.equal(git(sourceRoot,['rev-parse','HEAD']),before);await page.close();
  });
  await check('secret-key copy requires explicit consent and includes the key when confirmed',async()=>{
    await api(url+'/file?path=credentials.key',{content:'TEST-ONLY-NOT-A-REAL-KEY'},'PUT');
    await assert.rejects(()=>copy({paths:['credentials.key'],branch:'ui-review',destination:'secret-copy'}),/Include secret/i);
    await assert.rejects(()=>fs.stat(path.join(destRoot,'secret-copy/credentials.key')));
    const r=await copy({paths:['credentials.key'],branch:'ui-review',destination:'secret-copy',includeSecrets:true});
    assert.equal(r.published,false);assert.equal(git(destRoot,['show','HEAD:secret-copy/credentials.key']),'TEST-ONLY-NOT-A-REAL-KEY');
    assert.equal(await fs.readFile(path.join(sourceRoot,'credentials.key'),'utf8'),'TEST-ONLY-NOT-A-REAL-KEY');
  });
  await check('double-click selects files/folders and repository pickers follow both themes',async()=>{
    const page=await browser.newPage();await page.setViewport({width:1280,height:900});await page.goto(BASE+'/?t='+encodeURIComponent(token),{waitUntil:'networkidle2'});await page.evaluate(s=>openProject(s),source);await page.waitForSelector('[data-file="index.html"] .file-name');
    await page.click('[data-file="index.html"] .file-name',{clickCount:2});await page.waitForFunction(()=>S.selectMode&&S.sel.has('index.html'));await page.waitForSelector('[data-chk="index.html"]');assert.equal(await page.$eval('[data-chk="index.html"]',e=>e.checked),true);
    await page.click('#btnSelMode');await page.waitForFunction(()=>!S.selectMode);await page.waitForFunction(()=>!document.querySelector('[data-chk]'));await page.click('[data-dir="assets"] .car',{clickCount:2});await page.waitForFunction(()=>S.selectMode&&S.sel.has('assets'));
    await page.click('#btnRepoCopy');await page.waitForSelector('#repoCopyRepo',{visible:true});
    for(const light of [false,true]) {const colors=await page.evaluate(light=>{document.body.classList.toggle('light',light);const sel=document.querySelector('#repoCopyRepo');const c=getComputedStyle(sel),o=getComputedStyle(sel.options[0]);return {bg:c.backgroundColor,fg:c.color,optionBg:o.backgroundColor,optionFg:o.color,scheme:c.colorScheme}},light);assert.notEqual(colors.bg,colors.fg);assert.equal(colors.bg,light?'rgb(255, 255, 255)':'rgb(24, 33, 49)');assert.equal(colors.optionBg,colors.bg);assert.equal(colors.optionFg,colors.fg);assert.equal(colors.scheme,light?'light':'dark');}
    await page.select('#repoCopyRepo','owner/b');await page.click('#dlgYes');await page.waitForSelector('#repoCopySecrets',{visible:true});assert.equal(await page.$eval('#repoCopySecrets',e=>e.checked),false);await page.click('#repoCopySecrets');assert.equal(await page.$eval('#repoCopySecrets',e=>e.checked),true);await page.click('#dlgNo');await page.close();
  });
  console.log(`RESULT ${passed}/${passed+failed} isolated repository-copy checks passed (GitHub responses mocked)`);
 }finally{if(browser)await browser.close();if(server){server.kill('SIGTERM');await Promise.race([new Promise(r=>server.once('exit',r)),sleep(5000)]);if(server.exitCode===null)server.kill('SIGKILL')}if(temp)await fs.rm(temp,{recursive:true,force:true})}
 process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);console.error(logs.slice(-3000));process.exitCode=1});
