// Restricted local rigid GLB + versioned detail/curve pack. No network or executable content.
const MODEL='assets/study-model.glb',DETAIL='assets/study-surface.bin';
const MAX_MODEL=2*1024*1024,MAX_VERTICES=8192,MAX_INDICES=49152;
function require(ok){if(!ok)throw Error('Invalid offline graphics asset.');}
export function decodeStudyModel(buffer){
 require(buffer instanceof ArrayBuffer&&buffer.byteLength>=28&&buffer.byteLength<=MAX_MODEL);
 const d=new DataView(buffer),total=buffer.byteLength;
 require(d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===total);
 const js=d.getUint32(12,true),bh=20+js;
 require(js>0&&js<=65536&&js%4===0&&bh+8<=total&&d.getUint32(16,true)===0x4e4f534a);
 const len=d.getUint32(bh,true),start=bh+8;
 require(d.getUint32(bh+4,true)===0x004e4942&&len%4===0&&start+len===total);
 const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,20,js)));
 require(doc.asset?.version==='2.0'&&doc.buffers?.length===1&&doc.buffers[0].uri===undefined&&Number.isSafeInteger(doc.buffers[0].byteLength)&&doc.buffers[0].byteLength<=len&&len-doc.buffers[0].byteLength<=3);
 require(Array.isArray(doc.meshes)&&doc.meshes.length>=1&&doc.meshes.length<=16&&doc.accessors?.length===doc.meshes.length*3&&doc.bufferViews?.length===doc.meshes.length*3&&!doc.extensionsUsed&&!doc.extensionsRequired&&!doc.extensions&&!doc.images&&!doc.textures&&!doc.skins&&!doc.animations&&!doc.materials);
 function accessor(index,component,type,max){
  require(Number.isInteger(index)&&index>=0&&index<doc.accessors.length);
  const a=doc.accessors[index],v=doc.bufferViews[a?.bufferView],width=component===5126?4:2,components=type==='VEC3'?3:1,bytes=width*components;
  require(a&&v&&a.componentType===component&&a.type===type&&!a.sparse&&!a.normalized&&v.buffer===0&&v.byteStride===undefined&&Number.isInteger(a.count)&&a.count>0&&a.count<=max);
  const off=v.byteOffset??0,rel=a.byteOffset??0;
  require([off,rel,v.byteLength].every(Number.isSafeInteger)&&off>=0&&rel>=0&&(off+rel)%width===0&&v.byteLength>=rel+a.count*bytes&&off+v.byteLength<=doc.buffers[0].byteLength);
  return {count:a.count,offset:start+off+rel};
 }
 const models=Object.create(null);let totalVertices=0,totalIndices=0;
 for(const mesh of doc.meshes){require(typeof mesh.name==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(mesh.name)&&!Object.hasOwn(models,mesh.name)&&mesh.primitives?.length===1);const primitive=mesh.primitives[0];require((primitive.mode??4)===4&&!primitive.targets&&!primitive.extensions&&Object.keys(primitive.attributes??{}).length===2);
 const p=accessor(primitive.attributes.POSITION,5126,'VEC3',MAX_VERTICES),n=accessor(primitive.attributes.NORMAL,5126,'VEC3',MAX_VERTICES),i=accessor(primitive.indices,5123,'SCALAR',MAX_INDICES);
 totalVertices+=p.count;totalIndices+=i.count;require(p.count===n.count&&i.count%3===0&&totalVertices<=32768&&totalIndices<=196608);
 const vertices=new Float32Array(p.count*7),indices=new Uint16Array(i.count);
 for(let k=0;k<p.count;k++){
  const x=d.getFloat32(p.offset+k*12,true),y=d.getFloat32(p.offset+k*12+4,true),z=d.getFloat32(p.offset+k*12+8,true),nx=d.getFloat32(n.offset+k*12,true),ny=d.getFloat32(n.offset+k*12+4,true),nz=d.getFloat32(n.offset+k*12+8,true);
  require([x,y,z,nx,ny,nz].every(Number.isFinite)&&Math.abs(x)<=.501&&Math.abs(y)<=.501&&z>=-.001&&z<=1.001&&Math.abs(Math.hypot(nx,ny,nz)-1)<.002);
  const face=Math.abs(nz)>=Math.max(Math.abs(nx),Math.abs(ny))?0:Math.abs(nx)>Math.abs(ny)?(nx>0?2:4):(ny>0?3:1);
  vertices.set([x,y,z,nx,ny,nz,face],k*7);
 }
 for(let k=0;k<i.count;k++){const value=d.getUint16(i.offset+k*2,true);require(value<p.count);indices[k]=value;}
 models[mesh.name]={vertices,indices};
 }
 return models;
}
// SVP1 legacy or SVP2: four square R8 material layers, then 65 normalized motion samples.
export function decodeSurfacePack(buffer){
 require(buffer instanceof ArrayBuffer&&buffer.byteLength>=16&&buffer.byteLength<=512*1024);
 const d=new DataView(buffer),size=d.getUint32(4,true),count=d.getUint32(8,true),magic=d.getUint32(0,true),layers=magic===0x32505653?4:1,offset=16+size*size*layers;
 require([0x31505653,0x32505653].includes(magic)&&[64,128,256].includes(size)&&count===65&&d.getUint32(12,true)===buffer.byteLength&&buffer.byteLength===offset+count*4);
 const pixels=new Uint8Array(size*size*4),raw=new Uint8Array(buffer,16,size*size*layers),curve=new Float32Array(count);if(layers===4)pixels.set(raw);else for(let i=0;i<4;i++)pixels.set(raw,i*size*size);
 for(let i=0;i<count;i++){const v=d.getFloat32(offset+i*4,true);require(Number.isFinite(v)&&v>=0&&v<=1&&(!i||v>=curve[i-1]));curve[i]=v;}
 require(curve[0]===0&&curve[count-1]===1);return {size,pixels,curve};
}
export function sampleMotion(curve,t){const x=Math.max(0,Math.min(1,Number.isFinite(t)?t:0));if(!curve)return x*x*(3-2*x);const at=x*(curve.length-1),i=Math.floor(at),j=Math.min(curve.length-1,i+1);return curve[i]+(curve[j]-curve[i])*(at-i);}
async function read(path,limit,signal){
 const api=window.StudyVerseAssets;if(!api||typeof api.readArrayBuffer!=='function'||signal.aborted)return null;
 if(typeof api.has==='function'&&!api.has(path))return null;
 const meta=api.getMetadata?.(path);if(meta&&(!Number.isSafeInteger(meta.byteLength)||meta.byteLength<1||meta.byteLength>limit))return null;
 const value=await api.readArrayBuffer(path,{signal});if(signal.aborted||!(value instanceof ArrayBuffer)||value.byteLength>limit||value.byteLength===0)return null;if(meta&&value.byteLength!==meta.byteLength)return null;return value;
}
export function createStudyAssetSource(){
 let closed=false,controller=null,state=null,attempted=false;
 return {request(){if(closed||attempted)return;attempted=true;try{controller=new AbortController();}catch{return;}const signal=controller.signal;
  void (async()=>{let model=null,surface=null;
   try{const b=await read(MODEL,MAX_MODEL,signal);if(b)model=decodeStudyModel(b);}catch{}
   if(closed||signal.aborted)return;if(model)state={model,surface:null};
   try{const b=await read(DETAIL,512*1024,signal);if(b)surface=decodeSurfacePack(b);}catch{}
   if(!closed&&!signal.aborted&&surface)state={model,surface};
  })();},view:()=>state,motion:t=>sampleMotion(state?.surface?.curve,t),dispose(){closed=true;controller?.abort();controller=null;state=null;}};
}
