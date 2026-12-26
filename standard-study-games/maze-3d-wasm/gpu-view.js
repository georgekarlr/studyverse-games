import * as sdk from 'studyverse/sdk';
const {reportGraphicsDiagnostic}=sdk;
import {display} from './platform-display.js';
import {backend as createRenderer,check} from './mesh-renderer.js';
import {sampleMotion} from './study-assets.js';
import {createGraphicsControl,PRESETS} from './graphics-quality.js';

// The overlay also renders the software scene when WebGL is unavailable.
export function createGpuView(overlay,assets){
 const graphics=createGraphicsControl();
 let softwareShadow=null,detachSoftware=null;
 let lastReport=-Infinity,settings=PRESETS.Auto,canvas=null,gl=null,renderer=null,closed=false,failed=false,frames=0;
 function hide(){if(canvas)canvas.style.display='none';}
 function fallback(){hide();graphics.publish({renderer:'Canvas2D'});graphics.refresh();}
 function release(){
  renderer?.dispose(Boolean(gl?.isContextLost()));renderer=null;
 }
 function lost(event){event.preventDefault();release();fallback();}
 function restored(){
  if(closed||failed)return;
  try{renderer=createRenderer(gl,assets);frames=0;}catch{fail();}
 }
 function fail(){
  failed=true;release();display.dispose();
  if(!detachSoftware&&sdk.registerGraphicsEffects){
   detachSoftware=sdk.registerGraphicsEffects({shadows(level){softwareShadow=level;}});
  }
  fallback();
 }
 try{
  canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',display:'none',pointerEvents:'none'});
  overlay.parentNode.insertBefore(canvas,overlay);
  gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL unavailable.');
  renderer=createRenderer(gl,assets);display.attach(overlay,gl,true);
  canvas.addEventListener('webglcontextlost',lost);
  canvas.addEventListener('webglcontextrestored',restored);
 }catch{fail();}
 function begin(matrix,background,eye){
  if(closed||failed||!renderer||gl.isContextLost())return false;
  settings=graphics.frame(display.scale,display.managed);
  try{
   const w=Math.max(1,Math.round(overlay.width*settings.scale)),h=Math.max(1,Math.round(overlay.height*settings.scale));
   if(!overlay.width||!overlay.height)return false;
   if(canvas.width!==w)canvas.width=w;
   if(canvas.height!==h)canvas.height=h;
   renderer.begin(matrix,background,settings,eye,display.shadow);canvas.style.display='block';return true;
  }catch{fail();return false;}
 }
 function model(x,y,z,w,d,h,palette,angle,name,material,options){
  if(!renderer)return;
  try{renderer.model(x,y,z,w,d,h,palette,angle,name,material,options);}catch{fail();}
 }
 function end(){
  if(!renderer||gl.isContextLost())return false;
  try{
   const stats=renderer.end();display.finish();
   if(gl.isContextLost())return false;
   if(++frames===1||frames%120===0)check(gl,'render');
   const now=performance.now();
   if(now-lastReport>=1000){
    lastReport=now;
    reportGraphicsDiagnostic({code:'unknown_error',stage:'render',severity:'info',rendererKind:'webgl2',
     metrics:{reportedGpuBytes:stats.assetBytes+display.bytes,canvasWidth:gl.drawingBufferWidth,canvasHeight:gl.drawingBufferHeight,cpuSubmissionMs:stats.cpuMs,gpuElapsedMs:stats.gpuMs}});
   }
   graphics.publish({...stats,renderer:'WebGL 2',scale:settings.scale});return true;
  }catch{fail();return false;}
 }
 function dispose(){
  if(closed)return;
  closed=true;detachSoftware?.();display.dispose();graphics.dispose();release();
  canvas?.removeEventListener('webglcontextlost',lost);
  canvas?.removeEventListener('webglcontextrestored',restored);
  canvas?.remove();
 }
 return {begin,model,end,get shadow(){return failed?softwareShadow:display.shadow;},motion:t=>sampleMotion(assets.curve,t),dispose};
}
// Preserve the exact Canvas2D projection for world labels and directional inputs.
export function orthographicMatrix(cx,cy,w,h,scale){
 const ax=2*scale/w,ay=2*scale/h,depth=1/Math.max(8,w/scale+h/scale+12);
 return new Float32Array([ax,0,0,0,0,-.76*ay,-.65*depth,0,0,.65*ay,-.76*depth,0,-cx*ax,cy*.76*ay,cy*.65*depth,1]);
}
export function perspectiveMatrix(cam,cos,sin,focal,w,h,near=30,far=12000){
 // clip x = view.x * 2f/w; clip y = view.y * 2f/h + .08*view.z.
 const fx=2*focal/w,fy=2*focal/h,a=(far+near)/(far-near),b=-2*far*near/(far-near);
 const vx=-cam.x,vy=cam.y*sin-cam.z*cos,vz=cam.y*cos+cam.z*sin;
 return new Float32Array([fx,0,0,0,0,-fy*sin-.08*cos,-a*cos,-cos,0,fy*cos-.08*sin,-a*sin,-sin,fx*vx,fy*vy+.08*vz,a*vz+b,vz]);
}
