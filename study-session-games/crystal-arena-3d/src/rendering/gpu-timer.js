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
