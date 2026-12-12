// One geometry allocation per resident mesh. Reusable 72-byte opaque instances:
// three affine columns with translation in w, RGB/glow and material parameters.
// All authored joint hierarchies use rigid transforms and local nonuniform scale.
import {assertGpuUpload} from './arena-gpu-scope.js';
import {meshWinding,positiveOrientation} from './arena-mesh-winding.js';
import {createBatchRevision} from './arena-upload-cache.js';
export const INSTANCE_STRIDE=18;
const STRIDE=INSTANCE_STRIDE,MAX_INSTANCES=2048;
function capacity(n){let c=8;while(c<n)c*=2;return Math.min(MAX_INSTANCES,c);}
function pack(out,i,m,rgb,glow,metal,ground){
 const o=i*STRIDE;
 out[o]=m[0];out[o+1]=m[1];out[o+2]=m[2];out[o+3]=m[12];out[o+4]=m[4];out[o+5]=m[5];out[o+6]=m[6];out[o+7]=m[13];out[o+8]=m[8];out[o+9]=m[9];out[o+10]=m[10];out[o+11]=m[14];
 out[o+12]=rgb[0];out[o+13]=rgb[1];out[o+14]=rgb[2];out[o+15]=glow;
 out[o+16]=metal;out[o+17]=ground;
}
export function createInstanceBatches(gl,scope,geometry,palette,metrics){
 const meshes=new Map(),dynamic=new Map(),staticVisible=new Map(),staticPrepared=new WeakMap(),failedHigh=new Set();let frame=0,highUploads=0,uploadBytes=0,uploadCalls=0,skippedUploads=0,lastWinding=0,meshBytes=0,instanceBytes=0,detailCount=0,instanceGrowth=0,warming=false;
 const color=c=>palette[c]||c;
 const queues=[[],[],[]];
 function enqueue(m,b,twoSided){if(b.count)queues[(twoSided?0:m.winding)+1].push(m,b);}
 function flush(){for(let i=0;i<3;i++){const q=queues[i];for(let j=0;j<q.length;j+=2)issue(q[j],q[j+1],i===1);q.length=0;}}
 function allocate(name){
  const data=geometry[name];if(!data)throw Error('Arena model is unavailable.');
  let vbo,ibo;
  try{
   vbo=scope.buffer();ibo=scope.buffer();
   gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
   // WebGL index buffers must be initialized with ELEMENT_ARRAY_BUFFER.
   // Use the default VAO so a previously rendered batch is never modified.
   gl.bindVertexArray(null);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
   assertGpuUpload(gl,'Arena shared geometry');
   const mesh={vbo,ibo,count:data.indices.length,bytes:data.vertices.byteLength+data.indices.byteLength,used:frame,batches:new Map(),winding:meshWinding(name,data)};
   meshes.set(name,mesh);meshBytes+=mesh.bytes;if(name.startsWith('high_'))detailCount++;return mesh;
  }catch(error){scope.release(vbo);scope.release(ibo);throw error;}
  finally{gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
 }
 function acquire(name){const m=meshes.get(name)||allocate(name);m.used=frame;return m;}
 function bufferFor(m,kind){
  const slot=kind==='dynamic'?'dynamic'+frame%3:kind;if(m.batches.has(slot))return m.batches.get(slot);let vao,buffer;
  try{
   vao=scope.vertexArray();buffer=scope.buffer();gl.bindVertexArray(vao);
   gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);
   for(const [loc,offset] of [[0,0],[1,12]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,offset);}
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibo);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   for(let i=0;i<5;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,i===4?2:4,gl.FLOAT,false,STRIDE*4,i*16);gl.vertexAttribDivisor(2+i,1);}
   assertGpuUpload(gl,'Arena instance layout');
   const b={vao,buffer,capacity:0,count:0};m.batches.set(slot,b);return b;
  }catch(error){scope.release(vao);scope.release(buffer);throw error;}
  finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
 }
 function reserve(batch,count){
  if(count>MAX_INSTANCES)throw Error('Arena instance budget exceeded.');
  gl.bindBuffer(gl.ARRAY_BUFFER,batch.buffer);
  if(count>batch.capacity){const next=capacity(count);gl.bufferData(gl.ARRAY_BUFFER,next*STRIDE*4,gl.DYNAMIC_DRAW);assertGpuUpload(gl,'Arena instance allocation');instanceBytes+=(next-batch.capacity)*STRIDE*4;batch.capacity=next;batch.count=0;if(!warming)instanceGrowth++;}
 }
 function upload(batch,data,count){reserve(batch,count);if(count){gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,count*STRIDE);uploadBytes+=count*STRIDE*4;uploadCalls++;}batch.count=count;}
 function warm(name){const m=acquire(name),base=name.replace(/^high_/,'');const count=['facet','ball','low_ball','greave','crystal','ring','low_ring'].includes(base)?128:['energyArc','plinth'].includes(base)?64:32;
  for(let i=0;i<3;i++)reserve(bufferFor(m,'dynamic'+i),count);
  dynamic.set(name,{data:new Float32Array(count*STRIDE),count:0,revision:createBatchRevision(STRIDE,count),mesh:m,slot:-1,last:null});
 }
 function warmBase(){warming=true;try{for(const name of Object.keys(geometry))if(!name.startsWith('high_'))warm(name);
  for(const name of Object.keys(geometry))if(name.startsWith('high_')){try{warm(name);}catch(error){if(gl.isContextLost())throw error;const m=meshes.get(name);if(m)release(name,m);failedHigh.add(name);}}
 }finally{warming=false;}}
 function issue(m,b,twoSided=false){if(!b.count)return;const winding=twoSided?0:m.winding;if(winding!==lastWinding){if(winding){gl.enable(gl.CULL_FACE);gl.frontFace(winding>0?gl.CCW:gl.CW);}else gl.disable(gl.CULL_FACE);lastWinding=winding;}gl.bindVertexArray(b.vao);gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,b.count);metrics.draw(m.count,b.count);}
 function release(name,m){for(const b of m.batches.values()){instanceBytes-=b.capacity*STRIDE*4;scope.release(b.vao);scope.release(b.buffer);}meshBytes-=m.bytes;if(name.startsWith('high_'))detailCount--;scope.release(m.vbo);scope.release(m.ibo);meshes.delete(name);}
 function resolve(shape,level){
  if(level==='base')return shape;const variant=level+'_'+shape;
  if(!geometry[variant])return shape;
  if(level==='low')return variant;
  if(failedHigh.has(variant))return shape;
  if(meshes.has(variant))return variant;
  if(highUploads>=2)return shape;
  highUploads++;
  try{acquire(variant);return variant;}catch(error){if(gl.isContextLost())throw error;failedHigh.add(variant);return shape;}
 }
 function begin(){for(const q of queues)q.length=0;frame++;highUploads=0;uploadBytes=uploadCalls=skippedUploads=instanceGrowth=0;for(const d of dynamic.values()){d.count=0;d.twoSided=false;}}
 function add(shape,base,c,glow=0,metal=.2,ground=0){
  let d=dynamic.get(shape);if(!d){d={data:new Float32Array(8*STRIDE),count:0,revision:createBatchRevision(STRIDE),mesh:acquire(shape),slot:-1,last:null};dynamic.set(shape,d);}
  if(d.count>=MAX_INSTANCES)throw Error('Arena presentation instance limit exceeded.');
  if((d.count+1)*STRIDE>d.data.length){const next=new Float32Array(capacity(d.count+1)*STRIDE);next.set(d.data);d.data=next;instanceGrowth++;}
  if(d.mesh.winding&&!d.twoSided&&!positiveOrientation(base))d.twoSided=true;pack(d.data,d.count++,base,color(c),glow,metal,ground);
 }
 // Pack immutable group data once for each actual scenery tier, not each frame.
 function prepareGroup(group,detail,low){
  let byTier=staticPrepared.get(group);if(!byTier){byTier=new Map();staticPrepared.set(group,byTier);}
  const key=detail+':'+low;if(byTier.has(key))return byTier.get(key);
  const byMesh=new Map();
  for(const c of group.props){if(c.detail>detail)continue;const name=low&&geometry['low_'+c.shape]?'low_'+c.shape:c.shape;let list=byMesh.get(name);if(!list){list=[];byMesh.set(name,list);}list.push(c);}
  const result=[];for(const [name,list] of byMesh){const data=new Float32Array(list.length*STRIDE);for(let i=0;i<list.length;i++){const c=list[i];pack(data,i,c.m,color(c.color),c.glow,c.metal,c.ground);}result.push({name,data,count:list.length,twoSided:list.some(c=>!positiveOrientation(c.m))});}
  byTier.set(key,result);return result;
 }
 function prepareStatic(groups){
  const maxima=new Map();
  for(const [detail,low] of [[1,false],[2,false]]){const counts=new Map();for(const group of groups)for(const p of prepareGroup(group,detail,low))counts.set(p.name,(counts.get(p.name)||0)+p.count);for(const [name,n] of counts)maxima.set(name,Math.max(n,maxima.get(name)||0));}
  for(const [name,n] of maxima){const m=acquire(name);for(let i=0;i<3;i++)reserve(bufferFor(m,'static'+i),n);staticVisible.set(name,{parts:[],previous:[],count:0,data:new Float32Array(n*STRIDE),slot:0});}
 }
 function includeStatic(group,detail,low){for(const p of prepareGroup(group,detail,low)){const s=staticVisible.get(p.name);s.parts.push(p);s.count+=p.count;s.twoSided||=p.twoSided;}}
 let lastGroups=[],lastDetail=-1,staticDirty=true;
 function setStaticGroups(groups,detail){
  if(detail===lastDetail&&groups.length===lastGroups.length&&groups.every((g,i)=>g===lastGroups[i]))return;
  lastDetail=detail;lastGroups.length=groups.length;for(let i=0;i<groups.length;i++)lastGroups[i]=groups[i];
  for(const s of staticVisible.values()){s.parts.length=0;s.count=0;s.twoSided=false;}
  for(const group of groups)includeStatic(group,detail,false);staticDirty=true;
 }
 function renderOpaque(){
  for(const [name,s] of staticVisible){
   if(!s.count)continue;
   const m=acquire(name),changed=staticDirty&&(s.parts.length!==s.previous.length||s.parts.some((p,i)=>p!==s.previous[i]));
   if(changed){
    s.slot=(s.slot+1)%3;let offset=0;for(const p of s.parts){s.data.set(p.data,offset);offset+=p.data.length;}
    upload(bufferFor(m,'static'+s.slot),s.data,s.count);s.previous.length=s.parts.length;for(let i=0;i<s.parts.length;i++)s.previous[i]=s.parts[i];
   }
   enqueue(m,bufferFor(m,'static'+s.slot),s.twoSided);
  }
  staticDirty=false;
  for(const [name,d] of dynamic){if(!d.count)continue;const m=d.mesh,data=d.data,next=d.revision.exchange(data,d.count);let b=d.last;if(next===data&&b){skippedUploads++;}else{d.slot=(d.slot+1)%3;b=bufferFor(m,'dynamic'+d.slot);upload(b,data,d.count);d.last=b;d.data=next;}enqueue(m,b,d.twoSided);}flush();
 }
 function end(){gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
 return {warmBase,prepareStatic,begin,resolve,add,setStaticGroups,renderOpaque,end,restoreWinding(){if(lastWinding){gl.enable(gl.CULL_FACE);gl.frontFace(lastWinding>0?gl.CCW:gl.CW);}else gl.disable(gl.CULL_FACE);},releaseDetail(){
  for(const [name,m] of meshes)if(name.startsWith('high_'))release(name,m);
  for(const name of dynamic.keys())if(name.startsWith('high_'))dynamic.delete(name);failedHigh.clear();
 },stats(){return {meshBytes,instanceBytes,residentMeshes:meshes.size,detailResident:detailCount>0,uploadBytes,uploadCalls,skippedUploads,instanceGrowth};},dispose(){meshes.clear();dynamic.clear();staticVisible.clear();failedHigh.clear();}};
}
