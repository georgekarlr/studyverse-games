// Renderer-local instrumentation. No synchronous GPU waits or device identification.
export function createGpuPerformance(gl){
 let ext=null;try{ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');}catch{}
 let active=null,pending=[],gpuMs=null,draws=0,triangles=0,skipped=0,frame=0,latest=null,lastSample=0;
 const remove=q=>{try{gl.deleteQuery(q);}catch{}};
 function poll(){
  if(!ext||!pending.length)return;
  try{
   if(gl.getParameter(ext.GPU_DISJOINT_EXT)){for(const q of pending)remove(q);pending=[];gpuMs=null;return;}
   while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
    const q=pending.shift(),ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;remove(q);
    if(Number.isFinite(ms)&&ms>=0&&ms<1000){gpuMs=gpuMs===null?ms:gpuMs*.75+ms*.25;lastSample=frame;}
   }
  }catch{for(const q of pending)remove(q);pending=[];ext=null;gpuMs=null;}
 }
 return {
  begin(){frame++;draws=triangles=skipped=0;if(frame%3===0)poll();
   if(ext&&frame%6===0&&pending.length<3){
    try{const q=gl.createQuery();if(q){try{gl.beginQuery(ext.TIME_ELAPSED_EXT,q);active=q;}catch{remove(q);}}}catch{}
   }
  },
  draw(indices,instances=1){draws++;triangles+=indices/3*instances;},
  cull(count=1){skipped+=count;},
  end(extra){if(active){try{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(active);}catch{remove(active);}active=null;}
   latest={...extra,frame,sampleId:lastSample,draws,triangles,culled:skipped,gpuMs:frame-lastSample<120?gpuMs:null};return latest;},
  view:()=>latest,
  dispose(lost=false){if(!lost){if(active&&ext){try{gl.endQuery(ext.TIME_ELAPSED_EXT);}catch{}remove(active);}for(const q of pending)remove(q);}active=null;pending=[];latest=null;ext=null;}
 };
}
