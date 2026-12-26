import {backend,check} from './mesh-renderer.js';
import {display} from './platform-display.js';
import * as startup from './startup-errors.js';
// Asset-only WebGL 2; one geometry allocation per resident model and one reusable instance buffer.
import * as operatorModule1 from 'studyverse/sdk';
const {createLifecycle, attachContextLossHandler, reportGraphicsDiagnostic}=operatorModule1;
import * as operatorModule2 from './study-assets.js';
const {loadStudyAssets, sampleMotion}=operatorModule2;
import * as operatorModule3 from './graphics-quality.js';
const {createGraphicsControl,PRESETS}=operatorModule3;
function diagnostic(code,stage,severity='error',metrics){reportGraphicsDiagnostic({code,stage,severity,rendererKind:'webgl2',...(metrics?{metrics}:{})});}
export function createGpuView(canvas,onAvailability=()=>{}){
 const life=createLifecycle(),abort=new AbortController(),graphics=createGraphicsControl(),root=canvas.closest('main'),notice=root.querySelector('[data-startup-notice]');notice.hidden=false;notice.textContent='Preparing offline graphics…';let settings=PRESETS.Auto,assets=null,gl=null,engine=null,closed=false,ready=false,failed=false,recovery=null,task=null,lastReport=-Infinity,limits=null,rendered=0;
 function present(){notice.hidden=true;root.classList.add('graphics-ready');root.classList.remove('graphics-unavailable');}
 function notify(state,message){ready=state;notice.hidden=false;notice.textContent=state?'Preparing first scene…':message||'Graphics unavailable.';root.classList.remove('graphics-ready');root.classList.add('graphics-unavailable');onAvailability(state,message);}
 function fail(error,stage='render'){if(closed||failed)return;if(stage==='render'&&recovery&&gl?.isContextLost())return;failed=true;display.dispose();abort.abort();try{recovery?.dispose();}catch{}recovery=null;try{engine?.dispose(Boolean(gl?.isContextLost()));}catch{}engine=null;try{assets?.dispose();}catch{}assets=null;root.style.removeProperty('--operator-art');const support=error?.startup?.code==='capability_unsupported'?'unsupported':gl?'supported':'unknown';const message=startup.reportFailure(error,stage,support);startup.showStartupFailure(root,message);notify(false,message);}
 life.add(()=>{display.dispose();closed=true;ready=false;abort.abort();recovery?.dispose();engine?.dispose(Boolean(gl?.isContextLost()));engine=null;assets?.dispose();assets=null;graphics.dispose();notice.hidden=true;});
 function build(){rendered=0;const dims=gl.getParameter(gl.MAX_VIEWPORT_DIMS),max=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);limits=[Math.min(max,dims[0]),Math.min(max,dims[1])];return backend(gl,assets);}
 function prepare(){if(task)return task;task=(async()=>{let stage='decode';try{notice.hidden=false;notice.textContent='Preparing offline graphics…';assets=await loadStudyAssets(abort.signal,n=>{notice.textContent='Preparing offline graphics · '+n+'/4'});if(closed){assets.dispose();return false;}root.style.setProperty('--operator-art','url("'+assets.url+'")');stage='init';gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});if(!gl)throw startup.failAt('capability_unsupported','init','WebGL 2 is unavailable. Check browser graphics or return to Study Standard.');reportGraphicsDiagnostic({code:'unknown_error',stage:'init',severity:'info',rendererKind:'webgl2',rendererSupport:'supported'});engine=build();display.attach(canvas,gl,true);recovery=attachContextLossHandler(canvas,{onLost(){if(closed)return;engine?.dispose(true);engine=null;notify(false,'Graphics paused · restoring…');},onRebuildResources(){if(!closed&&!failed)engine=build();},onRestored(){if(!closed&&!failed){lastReport=-Infinity;notify(true,'');}},onRestoreFailed(){fail(startup.failAt('context_restore_failed','recovery','Graphics recovery failed. Reopen the game.'),'recovery');}});notify(true,'');return ready;}catch(e){if(!closed)fail(e,stage);return false;}})();return task}
 function begin(vp,background,eye){if(!ready||closed||!engine||gl.isContextLost())return false;settings=graphics.frame(display.scale,display.managed);const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return false;try{const ratio=Math.min(1.6,window.devicePixelRatio||1)*settings.scale,scale=Math.min(ratio,Math.sqrt(2000000/(w*h)),limits[0]/w,limits[1]/h);const bw=Math.max(1,Math.floor(w*scale)),bh=Math.max(1,Math.floor(h*scale));if(canvas.width!==bw)canvas.width=bw;if(canvas.height!==bh)canvas.height=bh;engine.begin(vp,background,settings,eye,display.shadow);return true;}catch(error){fail(error,'render');return false}}
 return {prepare,ready:()=>ready,quality:()=>settings,begin,motion:t=>sampleMotion(assets?.curve,t),model(...a){if(ready)try{engine.model(...a)}catch(error){fail(error,'render')}},end(){if(!ready||!engine)return false;try{const stats=engine.end();display.finish();if(++rendered===1||rendered%120===0)check(gl,'render');if(!notice.hidden)present();graphics.publish({...stats,renderer:'WebGL 2',scale:settings.scale});const now=performance.now();if(now-lastReport>=1000){lastReport=now;diagnostic('unknown_error','render','info',{reportedGpuBytes:stats.assetBytes+display.bytes,canvasWidth:gl.drawingBufferWidth,canvasHeight:gl.drawingBufferHeight,cpuSubmissionMs:stats.cpuMs,gpuElapsedMs:stats.gpuMs});}return true;}catch(error){fail(error,'render');return false;}},dispose:life.dispose};
}
export function orthographicMatrix(cx,cy,w,h,scale){
 const ax=2*scale/w,ay=2*scale/h,depth=1/Math.max(8,w/scale+h/scale+12);
 return new Float32Array([ax,0,0,0,0,-.76*ay,-.65*depth,0,0,.65*ay,-.76*depth,0,-cx*ax,cy*.76*ay,cy*.65*depth,1]);
}
export function perspectiveMatrix(cam,right,up,forward,focal,w,h,near=30,far=12000){
 const fx=2*focal/w,fy=2*focal/h,a=(far+near)/(far-near),b=-2*far*near/(far-near);
 const dot=(v)=>v[0]*cam.x+v[1]*cam.y+v[2]*cam.z,tx=-dot(right),ty=-dot(up),tz=-dot(forward),out=[];
 for(let k=0;k<3;k++)out.push(fx*right[k],fy*up[k]+.08*forward[k],a*forward[k],forward[k]);
 out.push(fx*tx,fy*ty+.08*tz,a*tz+b,tz);return new Float32Array(out);
}
