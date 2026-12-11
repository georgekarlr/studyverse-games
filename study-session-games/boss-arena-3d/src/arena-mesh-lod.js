import {PROFILES,buildProfileMesh,validateAssetMesh} from './arena-assets.js';
const PARTS=['helmet','chest','shoulder','greave','guardianCrown','guardianPlate','crystal'];
const PATH='assets/celestial-rigid-detail.glb',MAX_BYTES=2*1024*1024;
// Added beveled grooves between existing profile rings. Outer dimensions and anchor points remain unchanged.
export function createDetailedProfiles(){
 const out={};
 for(const id of PARTS){
  const profile=PROFILES[id],rings=[];
  for(let i=0;i<profile.length-1;i++){
   const a=profile[i],b=profile[i+1];rings.push(a);
   for(const t of [.16,.48,.84]){
    const inset=id==='crystal'?1:t===.48?.965:.992;
    rings.push([a[0]+(b[0]-a[0])*t,(a[1]+(b[1]-a[1])*t)*inset,(a[2]+(b[2]-a[2])*t)*inset]);
   }
  }
  rings.push(profile.at(-1));out[id]=buildProfileMesh(rings);
 }
 return out;
}
function assertMeshFormat(ok){if(!ok)throw Error('Invalid celestial detail model.');}
export function decodeDetailedGlb(buffer){
 assertMeshFormat(buffer instanceof ArrayBuffer&&buffer.byteLength>=28&&buffer.byteLength<=MAX_BYTES);
 const v=new DataView(buffer),total=buffer.byteLength;
 assertMeshFormat(v.getUint32(0,true)===0x46546c67&&v.getUint32(4,true)===2&&v.getUint32(8,true)===total);
 const jsonSize=v.getUint32(12,true),bh=20+jsonSize;
 assertMeshFormat(jsonSize>0&&jsonSize%4===0&&bh+8<=total&&v.getUint32(16,true)===0x4e4f534a);
 const binSize=v.getUint32(bh,true),start=bh+8;
 assertMeshFormat(v.getUint32(bh+4,true)===0x004e4942&&start+binSize===total&&binSize%4===0);
 const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,20,jsonSize)));
 assertMeshFormat(doc.asset?.version==='2.0'&&doc.buffers?.length===1&&doc.buffers[0].uri===undefined&&doc.buffers[0].byteLength===binSize&&doc.meshes?.length===PARTS.length&&doc.accessors?.length===PARTS.length*3&&doc.bufferViews?.length===PARTS.length*3&&!doc.extensionsUsed&&!doc.extensionsRequired&&!doc.images&&!doc.textures&&!doc.skins&&!doc.animations);
 function read(index,component,type){
  const a=doc.accessors[index],b=doc.bufferViews[a?.bufferView],width=component===5126?4:2,n=type==='VEC3'?3:1;
  assertMeshFormat(a&&b&&a.componentType===component&&a.type===type&&!a.sparse&&!a.normalized&&b.buffer===0&&b.byteStride===undefined&&Number.isInteger(a.count)&&a.count>0&&a.count<=24576);
  const offset=(b.byteOffset??0)+(a.byteOffset??0),bytes=a.count*n*width;
  assertMeshFormat(Number.isInteger(offset)&&offset>=0&&offset%width===0&&Number.isInteger(b.byteLength)&&b.byteLength>=bytes&&(a.byteOffset??0)+bytes<=b.byteLength&&offset+bytes<=binSize);
  const data=component===5126?new Float32Array(a.count*n):new Uint16Array(a.count*n);
  for(let i=0;i<data.length;i++)data[i]=component===5126?v.getFloat32(start+offset+i*width,true):v.getUint16(start+offset+i*width,true);
  return data;
 }
 const out=Object.create(null),expected=createDetailedProfiles();
 for(const m of doc.meshes){
  assertMeshFormat(PARTS.includes(m.name)&&!Object.hasOwn(out,m.name)&&m.primitives?.length===1);
  const q=m.primitives[0];assertMeshFormat(q.mode===4&&!q.targets&&!q.extensions&&Object.keys(q.attributes??{}).length===2);
  const positions=read(q.attributes.POSITION,5126,'VEC3'),normals=read(q.attributes.NORMAL,5126,'VEC3'),indices=read(q.indices,5123,'SCALAR');
  assertMeshFormat(positions.length===normals.length&&positions.length/3<=4096);
  const vertices=new Float32Array(positions.length*2);
  for(let i=0;i<positions.length;i+=3){vertices.set(positions.subarray(i,i+3),i*2);vertices.set(normals.subarray(i,i+3),i*2+3);}
  const mesh={vertices,indices},canonical=expected[m.name];
  assertMeshFormat(validateAssetMesh(mesh)&&vertices.length===canonical.vertices.length&&indices.length===canonical.indices.length&&vertices.every((x,i)=>Math.abs(x-canonical.vertices[i])<2e-7)&&indices.every((x,i)=>x===canonical.indices[i]));
  out[m.name]=mesh;
 }
 return out;
}
export async function loadDetailedMeshes(signal){
 const api=window.StudyVerseAssets;if(!api?.has?.(PATH)||typeof api.readArrayBuffer!=='function')return null;
 const meta=api.getMetadata?.(PATH);if(meta&&(!Number.isSafeInteger(meta.byteLength)||meta.byteLength>MAX_BYTES))return null;
 const bytes=await api.readArrayBuffer(PATH,{signal});return signal.aborted?null:decodeDetailedGlb(bytes);
}
// Pixel coverage, not a device identity or gameplay distance. A band prevents rapid level switching.
export function createActorLod(){
 const history=new Map();
 return {choose(key,actor,eye,height,quality,worldHeight){
  const distance=Math.max(1,Math.hypot(actor.x-eye[0],worldHeight*.5-eye[1],actor.z-eye[2]));
  const pixels=height*worldHeight*.866/distance,previous=history.get(key)||'base';
  let next=quality==='Low'||pixels<(previous==='low'?100:78)?'low':(quality==='High'||quality==='Ultra')&&pixels>(previous==='high'?145:180)?'high':'base';
  history.set(key,next);return next;
 },begin(keys){for(const k of history.keys())if(!keys.has(k))history.delete(k);}};
}
