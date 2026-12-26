import {terrainKind} from './crystal-lighting.js';
import * as sdk from 'studyverse/sdk';
import {PART_FLOATS,VERTEX_FLOATS} from './composite-format.js';
import {capacity,frustumPlanes,writeInstance} from './scene-batches.js';
import {meshRadii,sphere,castsShadow} from './mesh-visibility.js';

export function vertexLayouts(){
 return [
  {arrayStride:VERTEX_FLOATS*4,attributes:[
   {shaderLocation:0,format:'float32x3',offset:0},
   {shaderLocation:1,format:'float32x3',offset:12},
   {shaderLocation:2,format:'float32x3',offset:24},
   {shaderLocation:3,format:'float32',offset:36}]},
  {arrayStride:4,stepMode:'instance',attributes:[{shaderLocation:4,format:'uint32',offset:0}]}
 ];
}

export async function createBatches({device,assets,layout,staticCommands,signal,bind,main,shadow,buffer}){
 const usage=GPUBufferUsage,groups=new Map(),planes=new Float32Array(24);
 const radii=meshRadii(assets.meshes),frustum=assets.visibility;
 const ids=buffer(Uint32Array.from({length:32},(_,i)=>i),usage.VERTEX);
 let cullBytes=0;
 function upload(g){
  const {list,data,stride,mesh}=g;
  if(list.length>g.limit)throw Error('Arena batch is full.');
  for(let i=0;i<list.length;i++){
   const c=list[i],at=4+i*stride;
   writeInstance(c,data,at);
   data.set(c.pose||mesh.palette,at+12);
  }
  const end=4+list.length*stride,prev=g.previous;
  let first=0,last=end;
  if(g.initialized){
   while(first<end&&data[first]===prev[first])first++;
   if(first===end)return;
   while(last>first&&data[last-1]===prev[last-1])last--;
  }
  device.queue.writeBuffer(g.storage,first*4,data,first,last-first);
  prev.set(data.subarray(first,last),first);g.initialized=true;
 }
 for(const [name,mesh] of Object.entries(assets.meshes)){
  const limit=capacity(name,layout),stride=12+mesh.slots*PART_FLOATS;
  const data=new Float32Array(4+stride*limit);
  data[0]=stride/4;data[1]=terrainKind(name);
  const storage=buffer(data.byteLength,usage.STORAGE);
  groups.set(name,{mesh,limit,stride,data,storage,previous:new Float32Array(data.length),
   vertex:buffer(mesh.vertices,usage.VERTEX),index:buffer(mesh.indices,usage.INDEX),
   normal:bind(main,1,[{buffer:storage}]),depth:bind(shadow,1,[{buffer:storage}]),
   fixed:false,cast:castsShadow(name)&&data[1]!==1,list:[],visible:0,cull:null});
 }
 function updateLayout(commands){
  for(const g of groups.values())if(g.fixed)g.list.length=0;
  for(const c of commands){
   const g=groups.get(c.mesh);g.fixed=true;g.list.push(c);
  }
  for(const g of groups.values())if(g.fixed){
   upload(g);g.visible=g.list.length;
   if(g.cull){
    const bounds=new Float32Array(g.list.length*4);
    for(let i=0;i<g.list.length;i++){
     const b=sphere(g.list[i],radii);
     bounds.set([b.x,b.y,b.z,b.r],i*4);
    }
    g.cull.setBounds(bounds);
   }
  }
 }
 function dispose(){for(const g of groups.values())g.cull?.dispose();}
 try{
  // Reserve compute dispatches for repeated opaque scenery. Small moving
  // groups use the existing synchronous WASM classification in one call.
  for(const [name,g] of groups)if(name.startsWith('floor')){
   g.cull=await sdk.createGpuCullingBatch?.(device,{capacity:g.limit,elementCount:g.mesh.indices.length,indexed:true,signal});
   cullBytes+=g.cull?.gpuBytes||0;
  }
  updateLayout(staticCommands);
 }catch(error){dispose();throw error;}
 function prepare(encoder,camera,commands,height,config,updateShadow){
  frustum.update(camera.vp);frustumPlanes(camera.vp,planes);
  for(const g of groups.values()){
   if(g.fixed){g.cull?.encode(encoder,planes);continue;}
   g.visible=0;g.list.length=0;
  }
  const count=frustum.classify(commands,0,radii,height,config.lod);
  if(count!==commands.length)throw Error('Arena visibility limit exceeded.');
  // Visible instances form a prefix. Only the depth pass needs the tail.
  for(let i=0;i<count;i++)if(frustum.result(i)&1){
   const c=commands[i],g=groups.get(c.mesh);g.list.push(c);g.visible++;
  }
  if(updateShadow)for(let i=0;i<count;i++)if(!(frustum.result(i)&1)){
   const c=commands[i],g=groups.get(c.mesh);if(g.cast)g.list.push(c);
  }
  for(const g of groups.values())if(!g.fixed&&g.list.length)upload(g);
 }
 function draw(pass,depthOnly){
  for(const g of groups.values()){
   const count=depthOnly?(g.cast?g.list.length:0):g.visible;
   if(!count)continue;
   pass.setBindGroup(1,depthOnly?g.depth:g.normal);
   pass.setVertexBuffer(0,g.vertex);pass.setIndexBuffer(g.index,'uint32');
   if(!depthOnly&&g.cull)g.cull.draw(pass,1);
   else{pass.setVertexBuffer(1,ids);pass.drawIndexed(g.mesh.indices.length,count);}
  }
 }
 return {prepare,draw,updateLayout,dispose,cullBytes};
}
