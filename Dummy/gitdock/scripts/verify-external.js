#!/usr/bin/env node
// Opt-in integration verification: downloads a public repository and a fresh Laravel installation.
// No GitHub writes. Creates only disposable local projects, then deletes them.
'use strict';
const auth=require('./test-auth');
const BASE=process.env.GITDOCK_URL||'http://127.0.0.1:3000';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let token,passed=0,failed=0;const projects=[];
async function api(url,body,method=body===undefined?'GET':'POST'){const r=await fetch(BASE+url,{method,headers:{'content-type':'application/json','x-gitdock-session':token},body:body===undefined?undefined:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(`${r.status}: ${d.error}`);return d}
async function check(name,fn){try{await fn();passed++;console.log('PASS '+name)}catch(e){failed++;console.log('FAIL '+name+': '+e.message)}}
async function make(body){const d=await api('/api/projects',body);projects.push(d.slug);if(d.job){const until=Date.now()+240000;let status;while(Date.now()<until){const j=(await api(`/api/projects/${d.slug}/job?id=${d.job.id}`)).job;status=j.status;if(status==='done')return d.slug;if(['failed','cancelled'].includes(status))throw Error(j.note+'\n'+j.log.slice(-1800));await sleep(1000)}throw Error('Creation timed out after 240 seconds ('+status+')')}return d.slug}
(async()=>{auth.ensureTestUser();try{token=(await auth.signIn()).token;
 await check('public GitHub repository preflight succeeds without requiring a token',async()=>{const r=await api('/api/github/probe',{repo:'octocat/Hello-World'});if(!r.reachable)throw Error(r.reason);console.log('  repository: '+r.repo+', branch: '+r.defaultBranch)});
 await check('public GitHub repository clones and its README is readable',async()=>{const s=await make({name:'verify-public-'+Date.now().toString(36),cloneUrl:'https://github.com/octocat/Hello-World.git'});const f=await api(`/api/projects/${s}/file?path=README`);if(!/Hello World/i.test(f.content))throw Error('README contents incorrect')});
 await check('fresh Laravel installs, serves HTTP and stops cleanly',async()=>{const s=await make({name:'verify-laravel-'+Date.now().toString(36),template:'laravel'});const start=await api(`/api/projects/${s}/services/website/start`,{});const port=start.info.port;if(!port)throw Error('no service port');const r=await fetch(`http://127.0.0.1:${port}`);const text=await r.text();if(!r.ok||!/Laravel/.test(text))throw Error('Laravel responded '+r.status+': '+text.slice(0,200));const stopped=await api(`/api/projects/${s}/services/website/stop`,{});if(!stopped.stopped)throw Error('service did not stop')});
 }finally{for(const s of projects){try{await api('/api/projects/'+s,undefined,'DELETE');console.log('CLEANED '+s)}catch(e){if(!/404/.test(e.message)){failed++;console.error('cleanup failed '+s+': '+e.message)}}}auth.removeTestUser()}
 console.log(`RESULT ${passed}/${passed+failed} external integration checks passed`);process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
