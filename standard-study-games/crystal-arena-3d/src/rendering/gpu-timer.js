// Optional asynchronous GPU timing. Never wait for a query or block rendering.
export function createGpuTimer(gl){
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');let current=null,pending=[],ms=null;
 function poll(){if(!ext)return null;if(gl.getParameter(ext.GPU_DISJOINT_EXT)){for(const q of pending)gl.deleteQuery(q);pending=[];ms=null;return null;}while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){const q=pending.shift(),v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q);if(Number.isFinite(v)&&v>=0)ms=ms===null?v:ms*.8+v*.2;}return ms;}
 function begin(){if(!ext||current||pending.length>=3)return;current=gl.createQuery();if(current)gl.beginQuery(ext.TIME_ELAPSED_EXT,current);}
 function end(){if(!current)return;gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(current);current=null;}
 function dispose(lost=false){if(!lost){if(current){gl.endQuery(ext.TIME_ELAPSED_EXT);gl.deleteQuery(current);}for(const q of pending)gl.deleteQuery(q);}current=null;pending=[];ms=null;}
 return {poll,begin,end,dispose};
}
