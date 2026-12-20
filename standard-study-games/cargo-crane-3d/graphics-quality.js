// Per-game graphics preferences; never persist or modify study state.
export const PRESETS=Object.freeze({
 Auto:{scale:.9,lod:24,texture:true,wheels:20},Low:{scale:.55,lod:48,texture:false,wheels:8},Medium:{scale:.75,lod:28,texture:true,wheels:12},High:{scale:1,lod:14,texture:true,wheels:24},Ultra:{scale:1,lod:6,texture:true,wheels:24}
});
export function clock(){try{return performance.now();}catch{return Date.now();}}
export function createGraphicsControl(){
 const select=document.querySelector('[data-graphics-quality]'),report=document.querySelector('[data-graphics-report]');
 let mode='Auto',scale=.9,prior=null,ema=null,gpuEma=null,samples=0,lastReport=0,lastChange=0,last=null;
 const update=()=>{if(!report||!last)return;const fps=ema?Math.round(1000/ema):null;const gpu=Number.isFinite(last.gpuMs)?last.gpuMs.toFixed(1)+' ms':'Unavailable';const message=last.renderer==='WebGL 2'?last.renderer+' · '+Math.round(last.scale*100)+'% render scale · '+(fps===null?'FPS —':fps+' FPS')+' · GPU '+gpu+' · '+last.draws+' draws · '+last.triangles+' triangles · '+last.culled+' culled · '+last.lod+' simplified · '+last.resident+' resident meshes · '+Math.round(last.assetBytes/1024)+' KiB estimated asset GPU memory':'Graphics unavailable · native WebGL 2 required';if(report.textContent!==message)report.textContent=message;};
 function change(){mode=Object.hasOwn(PRESETS,select?.value)?select.value:'Auto';scale=PRESETS[mode].scale;gpuEma=null;samples=0;lastChange=clock();if(report)report.textContent='Graphics setting applies on the next rendered frame.';}
 select?.addEventListener('change',change);
 return {frame(renderScale=1,managed=false){const now=clock(),dt=prior===null?0:now-prior;prior=now;if(dt>=5&&dt<100){ema=ema===null?dt:ema*.9+dt*.1;samples++;}else if(dt>=100){ema=null;samples=0;}if(!managed&&mode==='Auto'&&last?.renderer==='WebGL 2'&&samples>=30&&now-lastChange>700){const load=gpuEma??ema;if(load!==null){const next=load>19?Math.max(.60,scale-.10):load<13.5?Math.min(1,scale+.025):scale;if(next!==scale){scale=next;lastChange=now;}}samples=0;}const effective=renderScale*(managed&&mode==='Auto'?1:scale);
    return {...PRESETS[mode],scale:effective,mode,lod:PRESETS[mode].lod/Math.max(.55,effective)};},
  publish(snapshot){last=snapshot;const now=clock();if(Number.isFinite(snapshot.newGpuMs))gpuEma=gpuEma===null?snapshot.newGpuMs:gpuEma*.8+snapshot.newGpuMs*.2;if(now-lastReport>500||lastReport===0){lastReport=now;update();}},refresh:update,dispose(){select?.removeEventListener('change',change);}};
}
// Conservative homogeneous clip tests. Reject only when all geometry is outside one plane.
export function frustum(matrix){
 const planes=[];for(const axis of [0,1,2])for(const sign of [-1,1])planes.push([matrix[3]+sign*matrix[axis],matrix[7]+sign*matrix[4+axis],matrix[11]+sign*matrix[8+axis],matrix[15]+sign*matrix[12+axis]]);
 return {sphere(x,y,z,r){return planes.every(p=>p[0]*x+p[1]*y+p[2]*z+p[3]>=-r*Math.hypot(p[0],p[1],p[2]));},polygon(points){return planes.every(p=>points.some(v=>p[0]*v[0]+p[1]*v[1]+p[2]*v[2]+p[3]>=0));},pixels(x,y,z,r,height){const w=matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15];if(w<=.001)return Infinity;return r*height*Math.max(Math.hypot(matrix[0],matrix[4],matrix[8]),Math.hypot(matrix[1],matrix[5],matrix[9]))/w;}};
}
export function createGpuTimer(gl){
 let ext=null;try{ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');}catch{}
 let active=null,queue=[],last=null;
 function clear(lost=false){if(!lost){if(active){try{gl.endQuery(ext.TIME_ELAPSED_EXT);}catch{}try{gl.deleteQuery(active);}catch{}}for(const q of queue)try{gl.deleteQuery(q);}catch{}}active=null;queue=[];}
 return {poll(){if(!ext)return null;try{if(gl.getParameter(ext.GPU_DISJOINT_EXT)){clear();last=null;return null;}if(queue.length&&gl.getQueryParameter(queue[0],gl.QUERY_RESULT_AVAILABLE)){const q=queue.shift(),ns=gl.getQueryParameter(q,gl.QUERY_RESULT);gl.deleteQuery(q);if(Number.isFinite(ns)&&ns>=0){last=ns/1e6;return last;}}}catch{clear();ext=null;last=null;}return null;},start(){if(!ext||active||queue.length>=2)return;try{active=gl.createQuery();if(active)gl.beginQuery(ext.TIME_ELAPSED_EXT,active);}catch{clear();ext=null;}},end(){if(!active)return;try{gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push(active);active=null;}catch{clear();ext=null;}},value:()=>last,dispose:clear};
}
