// Sample asynchronously at bounded intervals; reuse query objects.
export function createGpuTimer(gl){
 let ext=null;try{ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');}catch{}
 let current=null,pending=[],free=[],ms=null,frame=0;
 const remove=q=>{try{gl.deleteQuery(q);}catch{}};
 function dispose(lost=false){if(!lost){if(current){try{gl.endQuery(ext.TIME_ELAPSED_EXT);}catch{}remove(current);}for(const q of pending)remove(q);for(const q of free)remove(q);}current=null;pending=[];free=[];ms=null;}
 function poll(){if(!ext||frame%12!==0||!pending.length)return ms;
  try{if(gl.getParameter(ext.GPU_DISJOINT_EXT)){for(const q of pending)remove(q);pending=[];ms=null;return null;}
   while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){const q=pending.shift(),v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;free.push(q);if(Number.isFinite(v)&&v>=0&&v<1000)ms=ms===null?v:ms*.8+v*.2;}
  }catch{dispose(gl.isContextLost());ext=null;}return ms;
 }
 function begin(){frame++;if(!ext||current||pending.length>=3||frame%12!==1)return;try{const q=free.pop()||gl.createQuery();if(q){try{gl.beginQuery(ext.TIME_ELAPSED_EXT,q);current=q;}catch{remove(q);}}}catch{}}
 function end(){if(!current)return;try{gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(current);}catch{remove(current);}current=null;}
 return {poll,begin,end,dispose};
}

// Timestamp the graphics passes only. Skip samples while the previous pair
// is in flight. No fence or readback ever blocks the simulation thread.
export function createPassTimer(device){
 if(!device.features.has('timestamp-query'))return null;
 const querySet=device.createQuerySet({type:'timestamp',count:2});
 const result=device.createBuffer({size:16,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC});
 const read=device.createBuffer({size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
 let busy=false,disabled=false,ms=null;
 function writes(first,last){
  if(!first&&!last)return undefined;
  const stamps={querySet};
  if(first)stamps.beginningOfPassWriteIndex=0;
  if(last)stamps.endOfPassWriteIndex=1;
  return stamps;
 }
 function resolve(encoder){
  encoder.resolveQuerySet(querySet,0,2,result,0);
  encoder.copyBufferToBuffer(result,0,read,0,16);
 }
 async function collect(){
  busy=true;
  try{
   await read.mapAsync(GPUMapMode.READ);
   const data=new BigUint64Array(read.getMappedRange());
   const elapsed=Number(data[1]-data[0])/1e6;
   read.unmap();
   if(elapsed>0&&elapsed<1000)ms=ms===null?elapsed:ms*.8+elapsed*.2;
  }catch{disabled=true;ms=null;}
  finally{busy=false;}
 }
 return {writes,resolve,collect,get available(){return !busy&&!disabled;},get ms(){return ms;}};
}
