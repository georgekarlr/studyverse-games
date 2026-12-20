// GPU timing is opt-in. No query creation, polling, or driver readbacks in
// ordinary gameplay. Query objects are reused in the optional diagnostic mode.
export function createGpuPerformance(gl){
 let enabled=false,ext=null,active=null,pending=[],free=[],gpuMs=null,draws=0,triangles=0,skipped=0,frame=0,latest=null,lastSample=0;
 const remove=q=>{try{gl.deleteQuery(q);}catch{}};
 function clear(lost=false){if(!lost){if(active&&ext){try{gl.endQuery(ext.TIME_ELAPSED_EXT);}catch{}remove(active);}for(const q of pending)remove(q);for(const q of free)remove(q);}active=null;pending=[];free=[];ext=null;gpuMs=null;lastSample=0;}
 function poll(){if(!ext||!pending.length)return;
  try{if(gl.getParameter(ext.GPU_DISJOINT_EXT)){for(const q of pending)remove(q);pending=[];gpuMs=null;return;}
   while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){const q=pending.shift(),ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;free.push(q);if(Number.isFinite(ms)&&ms>=0&&ms<1000){gpuMs=gpuMs===null?ms:gpuMs*.75+ms*.25;lastSample=frame;}}
  }catch{clear();}}
 return {setEnabled(value){value=Boolean(value);if(value===enabled)return;enabled=value;clear();if(enabled){try{ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');}catch{}}},
  begin(){frame++;draws=triangles=skipped=0;if(!enabled||!ext)return;if(frame%12===0)poll();if(frame%12===0&&pending.length<2){try{const q=free.pop()||gl.createQuery();if(q){try{gl.beginQuery(ext.TIME_ELAPSED_EXT,q);active=q;}catch{remove(q);}}}catch{}}},
  draw(indices,instances=1){draws++;triangles+=indices/3*instances;},cull(count=1){skipped+=count;},
  end(extra){if(active){try{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(active);}catch{remove(active);}active=null;}latest={...extra,frame,sampleId:lastSample,draws,triangles,culled:skipped,gpuMs:enabled&&frame-lastSample<120?gpuMs:null};return latest;},
  view:()=>latest,dispose(lost=false){clear(lost);latest=null;enabled=false;}
 };
}
