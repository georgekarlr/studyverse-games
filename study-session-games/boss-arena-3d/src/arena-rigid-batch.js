import {createGpuScope,assertGpuUpload} from './arena-gpu-scope.js';
// One ordered opaque draw per actor, using rigid part transforms (not skeletal skinning).
// Unit-coordinate geometry is retained so the original procedural material grain is unchanged.
const MAX_PARTS=96,MAX_VERTICES=65535,MAX_CACHE_BYTES=32*1024*1024,MAX_LAYOUTS=48,MAX_STATIC_BLOCKS=64;
const MATRIX_FLOATS=MAX_PARTS*16,COLOR_FLOATS=MAX_PARTS*4,NORMAL_FLOATS=MAX_PARTS*12;
const NORMAL_OFFSET=MATRIX_FLOATS+COLOR_FLOATS*2;
// Inverse transpose of the affine upper-left 3x3, stored as std140 vec4 columns.
// Compute once per part, not per vertex. Reject singular/non-finite transforms.
function writeNormalMatrix(out,at,m){
 const ax=m[0],ay=m[1],az=m[2],bx=m[4],by=m[5],bz=m[6],cx=m[8],cy=m[9],cz=m[10];
 const x0=by*cz-bz*cy,y0=bz*cx-bx*cz,z0=bx*cy-by*cx;
 const x1=cy*az-cz*ay,y1=cz*ax-cx*az,z1=cx*ay-cy*ax;
 const x2=ay*bz-az*by,y2=az*bx-ax*bz,z2=ax*by-ay*bx;
 const det=ax*x0+ay*y0+az*z0;
 if(!Number.isFinite(det)||det===0)return false;
 const inv=1/det;
 out[at]=x0*inv;out[at+1]=y0*inv;out[at+2]=z0*inv;out[at+3]=0;
 out[at+4]=x1*inv;out[at+5]=y1*inv;out[at+6]=z1*inv;out[at+7]=0;
 out[at+8]=x2*inv;out[at+9]=y2*inv;out[at+10]=z2*inv;out[at+11]=0;
 for(let i=0;i<12;i++)if(!Number.isFinite(out[at+i]))return false;
 return true;
}
export const RIG_VERTEX=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=6) in float partIndex;
layout(std140) uniform RigParts {
 mat4 models[96];
 vec4 colors[96];
 vec4 params[96];
 vec4 normalColumns[288];
};
uniform mat4 vp;
out vec3 world,n,local;
flat out vec3 color;
flat out float glow,metal,ground,opacity;
void main(){
 int i=int(partIndex);mat4 m=models[i];vec4 w=m*vec4(pos,1.);
 int j=i*3;mat3 normalMatrix=mat3(normalColumns[j].xyz,normalColumns[j+1].xyz,normalColumns[j+2].xyz);
 world=w.xyz;local=pos;n=normalize(normalMatrix*norm);
 color=colors[i].xyz;glow=colors[i].w;metal=params[i].x;ground=params[i].y;opacity=params[i].z;
 gl_Position=vp*w;
}`;
export function rigFragment(source){
 return source.replace('uniform vec3 eye,color;','uniform vec3 eye;\nflat in vec3 color;').replace('uniform float glow,metal,ground,opacity;','flat in float glow,metal,ground,opacity;');
}
export function createRigidBatchRenderer(gl,program,geometry,palette,layoutSource,metrics){
 const block=gl.getUniformBlockIndex(program,'RigParts');
 const bytes=(NORMAL_OFFSET+NORMAL_FLOATS)*4;
 if(block===gl.INVALID_INDEX||gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE)<bytes||gl.getActiveUniformBlockParameter(program,block,gl.UNIFORM_BLOCK_DATA_SIZE)!==bytes)throw Error('Rigid batch uniform budget unavailable.');
 const uniforms={vp:gl.getUniformLocation(program,'vp'),eye:gl.getUniformLocation(program,'eye')};
 const scope=createGpuScope(gl);
 const staging=new Float32Array(bytes/4),cache=new Map(),staticBlocks=new Map();
 let cacheBytes=0,disposed=false,buffer,cacheBudget=16*1024*1024,layoutBudget=32,lastQuality=null;
 try{
   buffer=scope.buffer();gl.uniformBlockBinding(program,block,0);gl.bindBuffer(gl.UNIFORM_BUFFER,buffer);gl.bufferData(gl.UNIFORM_BUFFER,bytes,gl.DYNAMIC_DRAW);assertGpuUpload(gl,'Rigid uniform buffer');
 }catch(error){scope.dispose();throw error;}
 finally{gl.bindBuffer(gl.UNIFORM_BUFFER,null);}
 function release(layout){scope.release(layout.vao);scope.release(layout.vbo);scope.release(layout.ibo);cacheBytes-=layout.bytes;}
 function makeLayout(commands,baked){
   let count=0,indexCount=0;
   for(const c of commands){const g=geometry[c.shape];if(!g)return null;count+=g.vertices.length/6;indexCount+=g.indices.length;}
   const byteLength=count*28+indexCount*2;
   if(count>MAX_VERTICES||byteLength>cacheBudget||indexCount===0)return null;
   // Matching persisted records already contain the interleaved part-index mesh.
   // Dynamic/missing variants retain exact source assembly.
   if(baked&&(baked.vertices.length!==count*7||baked.indices.length!==indexCount))baked=null;
   const vertices=baked?.vertices??new Float32Array(count*7),indices=baked?.indices??new Uint16Array(indexCount);
   if(!baked){
     let vertex=0,index=0;
     commands.forEach((c,part)=>{const g=geometry[c.shape],start=vertex;
       for(let i=0;i<g.vertices.length;i+=6){const at=vertex++*7;vertices.set(g.vertices.subarray(i,i+6),at);vertices[at+6]=part;}
       for(const n of g.indices)indices[index++]=start+n;
     });
   }
   while(cache.size>=layoutBudget||cacheBytes+byteLength>cacheBudget){const key=cache.keys().next().value;if(key===undefined)return null;release(cache.get(key));cache.delete(key);}
   let vao,vbo,ibo;
   try{
     vao=scope.vertexArray();vbo=scope.buffer();ibo=scope.buffer();
     gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
     for(const [location,size,offset] of [[0,3,0],[1,3,12],[6,1,24]]){gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,28,offset);}
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
     assertGpuUpload(gl,'Rigid geometry layout');cacheBytes+=byteLength;return {vao,vbo,ibo,count:indexCount,bytes:byteLength};
   }catch{scope.release(vao);scope.release(vbo);scope.release(ibo);return null;}
   finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
 }
 function fill(commands){
   for(let i=0;i<commands.length;i++){const c=commands[i],rgb=palette[c.color]||c.color;
     if(!writeNormalMatrix(staging,NORMAL_OFFSET+i*12,c.base))return false;
     staging.set(c.base,i*16);
     const a=MATRIX_FLOATS+i*4,b=MATRIX_FLOATS+COLOR_FLOATS+i*4;
     staging[a]=rgb[0];staging[a+1]=rgb[1];staging[a+2]=rgb[2];staging[a+3]=c.glow;
     staging[b]=c.metal;staging[b+1]=c.ground;staging[b+2]=c.opacity;staging[b+3]=0;
   }
   return true;
 }
 // Immutable scene command arrays get a dedicated uniform buffer on first use.
 // Geometry still shares the existing layout cache. Dynamic actors use one staging buffer.
 function staticBlock(commands){
   let block=staticBlocks.get(commands);if(block)return block;
   if(staticBlocks.size>=MAX_STATIC_BLOCKS||!fill(commands))return null;
   try{block=scope.buffer();gl.bindBuffer(gl.UNIFORM_BUFFER,block);gl.bufferData(gl.UNIFORM_BUFFER,staging,gl.STATIC_DRAW);assertGpuUpload(gl,'Static scenery transform block');staticBlocks.set(commands,block);return block;}
   catch{scope.release(block);return null;}
   finally{gl.bindBuffer(gl.UNIFORM_BUFFER,null);}
 }
 function draw(commands,vp,eye,{immutable=false,assetGroup=null}={}){
   if(disposed||commands.length<2||commands.length>MAX_PARTS||commands.some(c=>c.opacity!==1))return false;
   const key=commands.map(c=>c.shape).join('|');let layout=cache.get(key);
   if(layout){cache.delete(key);cache.set(key,layout);}else{
     // Allow the original draws while an optional asset is pending; never pause gameplay.
     if(assetGroup!==null&&layoutSource?.pending(assetGroup))return false;
     const baked=assetGroup!==null?layoutSource?.lookup(assetGroup,key,geometry):null;
     layout=makeLayout(commands,baked);if(!layout)return false;cache.set(key,layout);
   }
   let selected=immutable?staticBlock(commands):null;
   if(!selected){if(!fill(commands))return false;selected=buffer;gl.bindBuffer(gl.UNIFORM_BUFFER,buffer);gl.bufferSubData(gl.UNIFORM_BUFFER,0,staging);}
   gl.useProgram(program);gl.uniformMatrix4fv(uniforms.vp,false,vp);gl.uniform3fv(uniforms.eye,eye);
   gl.bindBufferBase(gl.UNIFORM_BUFFER,0,selected);
   gl.bindVertexArray(layout.vao);gl.drawElements(gl.TRIANGLES,layout.count,gl.UNSIGNED_SHORT,0);metrics?.draw(layout.count);
   gl.bindVertexArray(null);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,null);gl.bindBuffer(gl.UNIFORM_BUFFER,null);
   return true;
 }
 return {draw,evictVariants(prefix){for(const [key,layout] of cache){if(key.split('|').some(s=>s.startsWith(prefix))){release(layout);cache.delete(key);}}},cacheBytes:()=>cacheBytes,setQuality(quality){if(quality===lastQuality)return;lastQuality=quality;const bytes=quality==='Low'?8:quality==='Medium'?12:quality==='Ultra'?32:20;cacheBudget=Math.min(MAX_CACHE_BYTES,bytes*1024*1024);layoutBudget=Math.min(MAX_LAYOUTS,quality==='Low'?16:quality==='Medium'?24:48);while(cache.size>layoutBudget||cacheBytes>cacheBudget){const key=cache.keys().next().value;if(key===undefined)break;release(cache.get(key));cache.delete(key);}},dispose({lost=false}={}){if(disposed)return;disposed=true;cache.clear();staticBlocks.clear();cacheBytes=0;scope.dispose({lost});if(!lost)gl.deleteProgram(program);}};
}
