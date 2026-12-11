// Isolated WebGL2 browser exercise using a minimal Guest SDK test double.
// The fixture serves only the packaged game directory on loopback.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.BOSS_PLAYWRIGHT?pathToFileURL(process.env.BOSS_PLAYWRIGHT).href:'playwright');
const root=fileURLToPath(new URL('../study-session-games/boss-arena-3d/',import.meta.url));
const sdk=`export function reportGraphicsDiagnostic(x){window.reports.push(x)};export function createLifecycle(){const a=[];return {add:f=>a.push(f),onEvent:(n,e,f,o)=>{n.addEventListener(e,f,o);a.push(()=>n.removeEventListener(e,f,o))},dispose(){for(const f of a.reverse())f();a.length=0}}};export function attachContextLossHandler(canvas,h){const lost=e=>{e.preventDefault();h.onLost()},restored=()=>{try{h.onRebuildResources();h.onRestored()}catch(e){h.onRestoreFailed(e)}};canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);return {dispose(){canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored)}}}`;
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://127.0.0.1').pathname;if(path==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"studyverse/sdk":"/sdk.js"}}</script><div id="root" style="width:360px;height:640px;position:relative"></div>');return;}if(path==='/sdk.js'){res.setHeader('Content-Type','text/javascript');res.end(sdk);return;}const file=resolve(root,'.'+decodeURIComponent(path));if(!file.startsWith(root.endsWith(sep)?root:root+sep))throw Error('outside fixture');let data=await readFile(file),ext=extname(file);if(ext==='.js'){res.setHeader('Content-Type','text/javascript');data=data.toString().replace(/import\s+['"]([^'"]+\.css)['"];?/g,(_,p)=>'document.head.append(Object.assign(document.createElement("link"),{rel:"stylesheet",href:new URL('+JSON.stringify(p)+',import.meta.url).href}));');}else res.setHeader('Content-Type',ext==='.css'?'text/css':ext==='.svg'?'image/svg+xml':'application/octet-stream');res.end(data);}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.BOSS_CHROME||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:720},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto('http://127.0.0.1:'+server.address().port+'/');
 const result=await page.evaluate(async()=>{
  window.reports=[];let audio=0;window.AudioContext=window.webkitAudioContext=window.Audio=function(){audio++;throw Error('unexpected audio creation');};
  window.StudyVerseAssets={has:()=>true,readArrayBuffer:async p=>{const r=await fetch('/'+p);if(!r.ok)throw Error('asset unavailable');return r.arrayBuffer();}};
  const check=(v,m)=>{if(!v)throw Error(m)},wait=ms=>new Promise(r=>setTimeout(r,ms));
  const proto=WebGL2RenderingContext.prototype,counters={createQuery:0,getQueryParameter:0},originals={};for(const k of Object.keys(counters)){originals[k]=proto[k];proto[k]=function(...a){counters[k]++;return originals[k].apply(this,a)};}
  const {renderSession}=await import('/src/main.js'),container=document.querySelector('#root'),state={checkMode:'after_answering',encounter:{mode:'completion',eligible:false,paused:false,canAdvance:true},revision:1,total:3,answeredCount:0,item:{type:'multiple_choice'}};
  const off=renderSession({container,subscribe(fn){fn(state);return ()=>{}},requestExit(){return true},submit(){return true},next(){return true},requestFinish(){return true}});
  try{
   for(let i=0;i<200&&container.querySelector('.ba-loading');i++)await wait(30);
   check(!container.querySelector('.ba-loading'),'loading unfinished');check(!container.textContent.includes('Arena unavailable'),'arena failed to load');
   const canvas=container.querySelector('canvas'),gl=canvas.getContext('webgl2');check(gl&&!gl.getContextAttributes().antialias,'MSAA not disabled');
   const menu=container.querySelector('[data-control="menu"]');check(menu&&!menu.disabled,'menu unavailable');
   canvas.focus();canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'w',code:'KeyW',bubbles:true}));await wait(400);
   const at=performance.now();while(performance.now()-at<150){}await wait(400);canvas.dispatchEvent(new KeyboardEvent('keyup',{key:'w',code:'KeyW',bubbles:true}));
   menu.click();check(![...container.querySelectorAll('.ba-menu-tab')].some(x=>x.textContent==='Sound'),'sound settings remain');
   const display=[...container.querySelectorAll('.ba-menu-tab')].find(x=>x.textContent==='Display');display.click();
   const report=container.textContent;check(report.includes('callback gap')&&report.includes('simulation backlog'),'telemetry missing');
   const long=report.match(/(\d+) frames ≥50 ms/);check(long&&Number(long[1])>=1,'injected stall not detected');
   const q=container.querySelector('select[aria-label="Graphics quality"]'),toggle=[...container.querySelectorAll('label')].find(x=>x.textContent.includes('GPU timing diagnostics'))?.querySelector('input');check(q.value==='High'&&![...q.options].some(o=>o.value==='Low')&&toggle&&!toggle.checked,'unexpected default');
   q.value='Medium';q.dispatchEvent(new Event('change'));[...container.querySelectorAll('button')].find(b=>b.textContent==='Resume').click();await wait(350);
   menu.click();[...container.querySelectorAll('.ba-menu-tab')].find(x=>x.textContent==='Display').click();const high=container.querySelector('select[aria-label="Graphics quality"]');high.value='High';high.dispatchEvent(new Event('change'));[...container.querySelectorAll('button')].find(b=>b.textContent==='Resume').click();await wait(350);
   check(!container.textContent.includes('Arena unavailable'),'quality resume failed');check(gl.getError()===gl.NO_ERROR,'WebGL error');check(audio===0,'audio created');check(counters.createQuery===0&&counters.getQueryParameter===0,'default GPU timing active');
   return {audioCreations:audio,defaultGpuQueries:counters.createQuery,antialias:gl.getContextAttributes().antialias,mediumAndHighResume:true,detectedLongFrames:Number(long[1]),gpuErrors:window.reports.filter(x=>x.severity==='error').length};
  }finally{off();for(const [k,v] of Object.entries(originals))proto[k]=v;}
 });
 assert.deepEqual(errors,[]);assert.equal(result.gpuErrors,0);console.log('Boss Arena Chromium smoke:',JSON.stringify(result));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
