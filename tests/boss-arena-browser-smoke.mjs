// Isolated WebGL2 browser exercise using a minimal Guest SDK test double.
// The fixture serves only the packaged game directory on loopback.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.BOSS_PLAYWRIGHT?pathToFileURL(process.env.BOSS_PLAYWRIGHT).href:'playwright');
const baseline=process.env.BOSS_BASELINE_ROOT;
const root=fileURLToPath(new URL('../study-session-games/boss-arena-3d/',import.meta.url));
const sdk=`export function reportGraphicsDiagnostic(x){window.reports.push(x)};export function createLifecycle(){const a=[];return {add:f=>a.push(f),onEvent:(n,e,f,o)=>{n.addEventListener(e,f,o);a.push(()=>n.removeEventListener(e,f,o))},dispose(){for(const f of a.reverse())f();a.length=0}}};export function attachContextLossHandler(canvas,h){const lost=e=>{e.preventDefault();h.onLost()},restored=()=>{try{h.onRebuildResources();h.onRestored()}catch(e){h.onRestoreFailed(e)}};canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);return {dispose(){canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored)}}}`;
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://127.0.0.1').pathname;if(path==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"studyverse/sdk":"/sdk.js"}}</script><div id="root" style="width:360px;height:640px;position:relative"></div>');return;}if(path==='/sdk.js'){res.setHeader('Content-Type','text/javascript');res.end(sdk);return;}const isBaseline=path.startsWith('/baseline/'),folder=isBaseline?baseline:root;if(!folder)throw Error('baseline unavailable');const file=resolve(folder,'.'+decodeURIComponent(isBaseline?path.slice(9):path));if(!file.startsWith(folder.endsWith(sep)?folder:folder+sep))throw Error('outside fixture');let data=await readFile(file),ext=extname(file);if(ext==='.js'){res.setHeader('Content-Type','text/javascript');data=data.toString().replace(/import\s+['"]([^'"]+\.css)['"];?/g,(_,p)=>'document.head.append(Object.assign(document.createElement("link"),{rel:"stylesheet",href:new URL('+JSON.stringify(p)+',import.meta.url).href}));');}else res.setHeader('Content-Type',ext==='.css'?'text/css':ext==='.svg'?'image/svg+xml':'application/octet-stream');res.end(data);}catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.BOSS_CHROME||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:390,height:720},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto('http://127.0.0.1:'+server.address().port+'/');
 const result=await page.evaluate(async()=>{
  window.reports=[];let audio=0;window.AudioContext=window.webkitAudioContext=window.Audio=function(){audio++;throw Error('unexpected audio creation');};
  window.StudyVerseAssets={has:()=>true,readArrayBuffer:async p=>{const r=await fetch('/'+p);if(!r.ok)throw Error('asset unavailable');return r.arrayBuffer();}};
  const check=(v,m)=>{if(!v)throw Error(m)},wait=ms=>new Promise(r=>setTimeout(r,ms));
  const proto=WebGL2RenderingContext.prototype,counters={createQuery:0,getQueryParameter:0,clear:0},originals={};for(const k of Object.keys(counters)){originals[k]=proto[k];proto[k]=function(...a){counters[k]++;return originals[k].apply(this,a)};}
  const {renderSession}=await import('/src/main.js'),container=document.querySelector('#root'),state={checkMode:'after_answering',encounter:{mode:'completion',eligible:false,paused:false,canAdvance:true},revision:1,total:3,answeredCount:0,item:{type:'multiple_choice'}};
  let receiveState;const off=renderSession({container,subscribe(fn){receiveState=fn;fn(state);return ()=>{}},requestExit(){return true},submit(){return true},next(){return true},requestFinish(){return true}});
  try{
   for(let i=0;i<200&&container.querySelector('.ba-loading');i++)await wait(30);
   check(!container.querySelector('.ba-loading'),'loading unfinished');check(!container.textContent.includes('Arena unavailable'),'arena failed to load');
   const canvas=container.querySelector('canvas'),gl=canvas.getContext('webgl2');check(gl&&!gl.getContextAttributes().antialias,'MSAA not disabled');
   const menu=container.querySelector('[data-control="menu"]');check(menu&&!menu.disabled,'menu unavailable');
   async function waitForDraws(n){const target=counters.clear+n;for(let i=0;i<300&&counters.clear<target;i++)await wait(20);check(counters.clear>=target,'render callbacks did not advance');}
   canvas.focus();canvas.dispatchEvent(new KeyboardEvent('keydown',{key:'w',code:'KeyW',bubbles:true}));await waitForDraws(4);
   // Run the block inside a browser animation callback, then require actual
   // game draws on subsequent callbacks before reading the rolling report.
   await new Promise(resolve=>requestAnimationFrame(()=>{const at=performance.now();while(performance.now()-at<180){}resolve();}));await waitForDraws(4);
   canvas.dispatchEvent(new KeyboardEvent('keyup',{key:'w',code:'KeyW',bubbles:true}));
   menu.click();check(![...container.querySelectorAll('.ba-menu-tab')].some(x=>x.textContent==='Sound'),'sound settings remain');
   const display=[...container.querySelectorAll('.ba-menu-tab')].find(x=>x.textContent==='Display');display.click();
   const report=container.textContent;check(report.includes('callback gap')&&report.includes('simulation backlog'),'telemetry missing');
   const long=report.match(/(\d+) frames ≥50 ms/);check(long&&Number(long[1])>=1,'injected stall not detected: '+report.slice(report.indexOf('Recent active frames'),report.indexOf('Recent active frames')+300));
   const q=container.querySelector('select[aria-label="Graphics quality"]'),toggle=[...container.querySelectorAll('label')].find(x=>x.textContent.includes('GPU timing diagnostics'))?.querySelector('input');check(q.value==='High'&&![...q.options].some(o=>o.value==='Low')&&toggle&&!toggle.checked,'unexpected default');
   const overlay=container.querySelector('.ba-overlay'),root=container.querySelector('.ba-root'),initialWidth=canvas.width,initialHeight=canvas.height,initialClear=counters.clear;
   const checkbox=name=>[...container.querySelectorAll('label')].find(x=>x.textContent.includes(name))?.querySelector('input');
   const setToggle=(input,value)=>{input.checked=value;input.dispatchEvent(new Event('change'));};
   const hud=checkbox('Detailed HUD'),reduced=checkbox('Reduced motion');check(hud&&reduced,'display switches missing');
   q.value='Ultra';q.dispatchEvent(new Event('change'));setToggle(toggle,true);setToggle(hud,true);setToggle(reduced,true);
   q.value='Medium';q.dispatchEvent(new Event('change'));setToggle(toggle,false);
   [...container.querySelectorAll('.ba-menu-tab')].find(x=>x.textContent==='Controls').click();const slider=container.querySelector('input[aria-label="Skill circle size"]');check(slider,'controller slider unavailable');slider.value='120';slider.dispatchEvent(new Event('input'));
   await wait(450);check(counters.clear===initialClear,'rendering behind settings');check(canvas.width===initialWidth&&canvas.height===initialHeight,'canvas resized during editing');check(!root.classList.contains('ba-detailed-hud')&&!root.classList.contains('ba-reduced-motion'),'HUD or motion applied before resume');check(root.style.getPropertyValue('--skill-scale')==='1','controller applied before resume');
   // Exercise host pause while a resume is pending: no prepare or simulation until unpaused.
   receiveState({...state,encounter:{...state.encounter,paused:true}});const resume=[...container.querySelectorAll('button')].find(b=>b.textContent==='Resume');resume.click();await wait(100);check(!overlay.hidden&&counters.clear===initialClear,'prepared while host paused');receiveState(state);
   let preparationDraws=0;const countedClear=proto.clear;proto.clear=function(...args){if(!overlay.hidden)preparationDraws++;return countedClear.apply(this,args);};
   for(let i=0;i<200&&!overlay.hidden;i++)await wait(20);proto.clear=countedClear;check(overlay.hidden,'resume did not finish');check(preparationDraws===1,'expected one paused preparation draw, got '+preparationDraws);check(root.classList.contains('ba-detailed-hud')&&root.classList.contains('ba-reduced-motion'),'display settings not applied');check(root.style.getPropertyValue('--skill-scale')==='1.2','controller setting not applied');check(canvas.width<initialWidth&&canvas.height<initialHeight,'Medium final resolution not applied');await wait(250);
   menu.click();[...container.querySelectorAll('.ba-menu-tab')].find(x=>x.textContent==='Display').click();const high=container.querySelector('select[aria-label="Graphics quality"]');check(high.value==='Medium','draft not committed');check(container.textContent.includes('Last settings preparation:'),'preparation diagnostic missing');high.value='High';high.dispatchEvent(new Event('change'));setToggle(checkbox('Reduced motion'),false);setToggle(checkbox('Detailed HUD'),false);[...container.querySelectorAll('button')].find(b=>b.textContent==='Resume').click();
   for(let i=0;i<200&&!overlay.hidden;i++)await wait(20);check(overlay.hidden,'second resume did not finish');await wait(350);check(canvas.width===initialWidth&&canvas.height===initialHeight,'High resolution not restored');
   // No-change resume must not resize the canvas; the menu retains telemetry.
   menu.click();[...container.querySelectorAll('.ba-menu-tab')].find(x=>x.textContent==='Display').click();const beforeNoChange=[canvas.width,canvas.height];[...container.querySelectorAll('button')].find(b=>b.textContent==='Resume').click();for(let i=0;i<200&&!overlay.hidden;i++)await wait(20);check(overlay.hidden&&canvas.width===beforeNoChange[0]&&canvas.height===beforeNoChange[1],'no-change resume resized canvas');await wait(100);
   check(!container.textContent.includes('Arena unavailable'),'quality resume failed');check(gl.getError()===gl.NO_ERROR,'WebGL error');check(audio===0,'audio created');check(counters.createQuery===0&&counters.getQueryParameter===0,'default GPU timing active');
   return {audioCreations:audio,defaultGpuQueries:counters.createQuery,antialias:gl.getContextAttributes().antialias,mediumAndHighResume:true,frozenMenu:true,pausedPreparationDraws:preparationDraws,hostPauseRespected:true,controllerDraft:true,detectedLongFrames:Number(long[1]),gpuErrors:window.reports.filter(x=>x.severity==='error').length};
  }finally{off();for(const [k,v] of Object.entries(originals))proto[k]=v;}
 });
 assert.deepEqual(errors,[]);assert.equal(result.gpuErrors,0);console.log('Boss Arena Chromium smoke:',JSON.stringify(result));
 if(baseline){
  const benchmark=await page.evaluate(async()=>{
   const proto=WebGL2RenderingContext.prototype;
   async function run(prefix){
    window.StudyVerseAssets={has:()=>true,readArrayBuffer:async p=>(await fetch(prefix+'/'+p)).arrayBuffer()};
    const {loadArenaAssets}=await import(prefix+'/src/arena-asset-store.js'),{createScene}=await import(prefix+'/src/scene.js'),{createArenaCamera}=await import(prefix+'/src/arena-camera.js');
    const assets=await loadArenaAssets(new AbortController().signal),camera=createArenaCamera().view(),canvas=document.createElement('canvas');
    if('shield' in assets)assets.shield=null; // identical opaque visual workload for Phase 6 regression
    canvas.style.cssText='width:240px;height:320px';document.body.append(canvas);
    const counts={calls:0,bytes:0,draws:0,triangles:0},oldUpload=proto.bufferSubData,oldDraw=proto.drawElementsInstanced;
    proto.bufferSubData=function(target,offset,src,start=0,length=src.length-start){counts.calls++;counts.bytes+=length*src.BYTES_PER_ELEMENT;return oldUpload.apply(this,arguments);};
    proto.drawElementsInstanced=function(mode,count,type,offset,instances){counts.draws++;counts.triangles+=count*instances/3;return oldDraw.apply(this,arguments);};
    let scene;try{scene=createScene(canvas,assets,m=>{throw Error(m)});const timings=[],idleTimings=[],movingTimings=[],p={x:0,z:3.8,heading:0},b={x:0,z:-1.8,heading:0},settings={quality:'High',eligible:false,phase:'arena',resolutionScale:1};
     const world={player:p,boss:b,t:0,camera,reducedMotion:true,moving:0,bossMoving:0,gaitPhase:0,heroGaitPhase:0,guardianAction:{kind:'idle',progress:0},guardianAegis:{active:true,flash:0,progress:1},phase:2,summons:[],effects:[],victory:0};
     for(let i=0;i<60;i++)scene.render(world,settings);
     Object.assign(counts,{calls:0,bytes:0,draws:0,triangles:0});
     for(let i=0;i<120;i++){const s=performance.now();scene.render(world,settings);const elapsed=performance.now()-s;timings.push(elapsed);idleTimings.push(elapsed);}
     const idle={...counts};Object.assign(counts,{calls:0,bytes:0,draws:0,triangles:0});
     for(let i=0;i<240;i++){world.t=i/60;world.reducedMotion=false;world.moving=1;world.bossMoving=.65;world.heroGaitPhase=i*.04%1;world.gaitPhase=i*.02%1;p.x=Math.sin(i*.021)*3;p.z=3+Math.cos(i*.021);b.x=Math.cos(i*.014)*1.5;b.z=-1.8+Math.sin(i*.014);p.heading=i*.013;b.heading=i*.009;world.guardianAegis.active=i%120<72;const s=performance.now();scene.render(world,settings);const elapsed=performance.now()-s;timings.push(elapsed);movingTimings.push(elapsed);}
     const gl=canvas.getContext('webgl2');if(gl.getError()!==gl.NO_ERROR)throw Error('benchmark GL error');const p95=a=>{a.sort((x,y)=>x-y);return a[Math.ceil(a.length*.95)-1]};return {idle,moving:{...counts},p95SubmissionMs:p95(timings),idleP95Ms:p95(idleTimings),movingP95Ms:p95(movingTimings),stats:scene.performance()};
    }finally{scene?.dispose();assets.dispose();canvas.remove();proto.bufferSubData=oldUpload;proto.drawElementsInstanced=oldDraw;}
   }
   const before=await run('/baseline'),after=await run(''),afterRepeat=await run(''),beforeRepeat=await run('/baseline');return {before,after,beforeRepeat,afterRepeat};
  });
  assert.equal(benchmark.after.idle.calls,0,'unchanged scene still uploads instances');
  assert.ok(benchmark.after.moving.draws<benchmark.before.moving.draws,'moving draw count did not improve');
  assert.equal(benchmark.after.moving.triangles,benchmark.before.moving.triangles,'unexpected geometry workload change');
  assert.ok(benchmark.after.moving.bytes<benchmark.before.moving.bytes,'moving upload bytes did not improve');
  console.log('Boss Arena before/after benchmark:',JSON.stringify(benchmark));
 }

 const shieldCheck=await page.evaluate(async()=>{
  const check=(v,m)=>{if(!v)throw Error(m)},proto=WebGL2RenderingContext.prototype;
  window.StudyVerseAssets={has:()=>true,readArrayBuffer:async p=>(await fetch('/'+p)).arrayBuffer()};
  const {loadArenaAssets}=await import('/src/arena-asset-store.js'),{createScene}=await import('/src/scene.js'),{createArenaCamera}=await import('/src/arena-camera.js');
  const assets=await loadArenaAssets(new AbortController().signal);check(assets.shield,'shield asset not decoded');
  const canvas=document.createElement('canvas');canvas.style.cssText='width:360px;height:640px';document.body.append(canvas);
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'}),oldDraw=proto.drawElements,oldUpload=proto.bufferData,oldTex=proto.texImage2D;
  let draws=0,uploads=0,textureUploads=0;
  proto.drawElements=function(...args){if(this===gl){check(this.isEnabled(this.BLEND)&&this.isEnabled(this.DEPTH_TEST)&&!this.getParameter(this.DEPTH_WRITEMASK)&&this.isEnabled(this.CULL_FACE)&&this.getParameter(this.FRONT_FACE)===this.CCW,'incorrect transparent pass state');draws++;}return oldDraw.apply(this,args);};
  proto.bufferData=function(...args){if(this===gl)uploads++;return oldUpload.apply(this,args);};proto.texImage2D=function(...args){if(this===gl)textureUploads++;return oldTex.apply(this,args);};
  const camera=createArenaCamera().view(),player={x:0,z:3.8,heading:0},boss={x:0,z:-1.8,heading:0},world={player,boss,t:0,camera,reducedMotion:true,moving:0,bossMoving:0,gaitPhase:0,heroGaitPhase:0,guardianAction:{kind:'idle',progress:0},guardianAegis:{active:true,flash:0,progress:1},barrier:1,blockedFlash:0,phase:2,summons:[],effects:[],victory:0},settings={quality:'High',eligible:false,phase:'arena',resolutionScale:1};let scene,fallbackScene;
  try{scene=createScene(canvas,assets,m=>{throw Error(m)});scene.render(world,settings);const first=scene.performance();check(first.shieldAvailable&&first.shieldShells===2&&first.shieldFallbacks===0&&draws===2,'expected two transparent shields: '+JSON.stringify(first));
   check(!gl.isEnabled(gl.BLEND)&&gl.getParameter(gl.DEPTH_WRITEMASK),'opaque GL state not restored');uploads=textureUploads=draws=0;
   const samples=[];for(let i=0;i<120;i++){world.t=i/60;const start=performance.now();scene.render(world,settings);samples.push(performance.now()-start);}check(draws===240&&uploads===0&&textureUploads===0,'shield resources recreated during gameplay');
   samples.sort((a,b)=>a-b);const shellP95=samples[Math.ceil(samples.length*.95)-1],steadyAllocations=uploads,steadyTextures=textureUploads;
   // Compare hero barrier alone; leave the guardian state and camera unchanged.
   const covered=new Uint8Array(canvas.width*canvas.height*4),uncovered=new Uint8Array(covered.length);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,covered);world.barrier=0;scene.render(world,settings);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,uncovered);let changedPixels=0;for(let i=0;i<covered.length;i+=4)if(Math.abs(covered[i]-uncovered[i])+Math.abs(covered[i+1]-uncovered[i+1])+Math.abs(covered[i+2]-uncovered[i+2])>8)changedPixels++;check(changedPixels>100&&changedPixels<canvas.width*canvas.height,'hero shell did not visibly blend');
   world.guardianAegis.active=false;world.barrier=0;draws=0;scene.render(world,settings);check(scene.performance().shieldShells===0&&draws===0,'inactive shells still drawn');
   world.guardianAegis.active=true;world.barrier=1;settings.quality='Medium';scene.render(world,settings);check(scene.performance().shieldFallbacks===2&&draws===0,'Medium fallback not applied');
   settings.quality='High';settings.resolutionScale=.65;scene.render(world,settings);check(scene.performance().shieldFallbacks===2,'constrained Auto fallback failed');
   settings.resolutionScale=1;settings.quality='Ultra';scene.render(world,settings);check(scene.performance().shieldShells===2&&draws===2,'Ultra failed to restore shell');
   check(gl.getError()===gl.NO_ERROR,'shield GL error');scene.dispose();scene=null;
   // Missing optional art retains the existing playable renderer.
   fallbackScene=createScene(canvas,{...assets,shield:null},m=>{throw Error(m)});fallbackScene.render(world,settings);check(!fallbackScene.performance().shieldAvailable&&fallbackScene.performance().shieldFallbacks===2,'missing asset fallback failed');check(gl.getError()===gl.NO_ERROR,'fallback GL error');
   return {trianglesPerShell:assets.shield.indices.length/3,activeShells:first.shieldShells,changedPixels,steadyDraws:240,steadyBufferAllocations:steadyAllocations,steadyTextureUploads:steadyTextures,shellCpuP95Ms:shellP95,opaqueStateRestored:true,inactiveDraws:0,mediumFallback:true,constrainedFallback:true,ultraRestore:true,missingAssetFallback:true,gpuErrors:0};
  }finally{fallbackScene?.dispose();scene?.dispose();assets.dispose();canvas.remove();proto.drawElements=oldDraw;proto.bufferData=oldUpload;proto.texImage2D=oldTex;}
 });
 console.log('Boss Arena transparent shield:',JSON.stringify(shieldCheck));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
