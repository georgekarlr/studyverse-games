import {reportGraphicsDiagnostic} from 'studyverse/sdk';
// Explicit GPU ownership for one renderer generation. Partial construction and
// cache eviction use the same release path; lost contexts abandon invalid handles.
export function createGpuScope(gl){
 const owned=new Map();let closed=false;
 function own(handle,release){
   if(closed)throw Error('Arena graphics scope is closed.');
   if(!handle)throw Error('Arena GPU allocation unavailable.');
   owned.set(handle,release);return handle;
 }
 function release(handle){const fn=owned.get(handle);if(!fn)return;owned.delete(handle);try{fn(handle);}catch{}}
 return {
   buffer:()=>own(gl.createBuffer(),v=>gl.deleteBuffer(v)),
   texture:()=>own(gl.createTexture(),v=>gl.deleteTexture(v)),
   vertexArray:()=>own(gl.createVertexArray(),v=>gl.deleteVertexArray(v)),
   program:handle=>own(handle,v=>gl.deleteProgram(v)),
   release,
   dispose({lost=false}={}){if(closed)return;closed=true;if(!lost)for(const h of Array.from(owned.keys()).reverse())release(h);owned.clear();},
 };
}
export function assertGpuUpload(gl,label){
 const status=gl.getError();
 if(status===gl.NO_ERROR)return;
 reportGraphicsDiagnostic({code:[1280,1281,1282,1285,1286,37442].includes(status)?status:'unknown_error',stage:'upload',severity:status===gl.CONTEXT_LOST_WEBGL?'warn':'error',rendererKind:'webgl2'});
 const reason=status===gl.OUT_OF_MEMORY?'could not allocate graphics memory':status===gl.INVALID_OPERATION?'encountered an invalid graphics operation':status===gl.INVALID_VALUE?'received an invalid graphics value':status===gl.INVALID_ENUM?'received an invalid graphics setting':status===gl.INVALID_FRAMEBUFFER_OPERATION?'encountered an incomplete framebuffer':status===gl.CONTEXT_LOST_WEBGL?'was interrupted by graphics context loss':'encountered a graphics error';
 throw Error(label+' '+reason+' ('+status+').');
}
