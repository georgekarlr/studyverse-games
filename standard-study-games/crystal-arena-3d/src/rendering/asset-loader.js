import {ArenaStartupError,fail} from '../arena-errors.js';
// Strict local rigid mesh libraries; no procedural substitute or alternate renderer.
const MAX_BYTES=512*1024;
// Avoid the CommonJS require alias injected by StudyVerse's module factory.
function assertMeshFormat(ok){if(!ok)fail('mesh');}
export function decodeMeshLibrary(buffer,names){
 assertMeshFormat(buffer instanceof ArrayBuffer&&buffer.byteLength>=28&&buffer.byteLength<=MAX_BYTES);
 const view=new DataView(buffer),size=buffer.byteLength;
 assertMeshFormat(view.getUint32(0,true)===0x46546c67&&view.getUint32(4,true)===2&&view.getUint32(8,true)===size);
 const jsonSize=view.getUint32(12,true),binHeader=20+jsonSize;
 assertMeshFormat(jsonSize>0&&jsonSize%4===0&&binHeader+8<=size&&view.getUint32(16,true)===0x4e4f534a);
 const binSize=view.getUint32(binHeader,true),binStart=binHeader+8;
 assertMeshFormat(view.getUint32(binHeader+4,true)===0x004e4942&&binSize%4===0&&binStart+binSize===size);
 const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,20,jsonSize)));
 assertMeshFormat(doc.asset?.version==='2.0'&&doc.buffers?.length===1&&doc.buffers[0].uri===undefined&&Number.isSafeInteger(doc.buffers[0].byteLength)&&doc.buffers[0].byteLength>0&&doc.buffers[0].byteLength<=binSize&&binSize-doc.buffers[0].byteLength<=3);
 assertMeshFormat(doc.meshes?.length===names.length&&doc.accessors?.length===names.length*3&&doc.bufferViews?.length===names.length*2);
 assertMeshFormat(!doc.extensionsUsed&&!doc.extensionsRequired&&!doc.images&&!doc.textures&&!doc.skins&&!doc.animations);
 function accessor(index,component,type){
   assertMeshFormat(Number.isInteger(index)&&index>=0&&index<doc.accessors.length);
   const a=doc.accessors[index],v=doc.bufferViews[a.bufferView],width=component===5126?4:2;
   assertMeshFormat(a.componentType===component&&a.type===type&&!a.sparse&&!a.normalized&&v&&v.buffer===0&&Number.isInteger(a.count)&&a.count>0&&a.count<=24576);
   const start=v.byteOffset??0,relative=a.byteOffset??0,bytes=width*(type==='VEC3'?3:1),stride=v.byteStride??bytes;
   assertMeshFormat([start,relative,v.byteLength,stride].every(Number.isSafeInteger)&&start>=0&&relative>=0&&v.byteLength>0&&stride>=bytes&&start+v.byteLength<=doc.buffers[0].byteLength&&relative+(a.count-1)*stride+bytes<=v.byteLength);
   return {count:a.count,start:binStart+start+relative,stride};
 }
 const out=Object.create(null);
 for(const m of doc.meshes){
   assertMeshFormat(typeof m.name==='string'&&names.includes(m.name)&&!Object.hasOwn(out,m.name)&&m.primitives?.length===1);
   const p=m.primitives[0];assertMeshFormat(p.mode===4&&!p.targets&&!p.extensions&&Object.keys(p.attributes??{}).length===2);
   const pos=accessor(p.attributes.POSITION,5126,'VEC3'),norm=accessor(p.attributes.NORMAL,5126,'VEC3'),idx=accessor(p.indices,5123,'SCALAR');
   assertMeshFormat(pos.count===norm.count&&pos.count<=4096&&idx.count%3===0);
   const vertices=new Float32Array(pos.count*6),indices=new Uint16Array(idx.count);
   for(let i=0;i<pos.count;i++)for(let k=0;k<3;k++){vertices[i*6+k]=view.getFloat32(pos.start+i*pos.stride+k*4,true);vertices[i*6+3+k]=view.getFloat32(norm.start+i*norm.stride+k*4,true);}
   for(let i=0;i<idx.count;i++)indices[i]=view.getUint16(idx.start+i*idx.stride,true);
   const mesh={vertices,indices};
   assertMeshFormat(vertices.every(Number.isFinite)&&indices.every(i=>i<pos.count));
   for(let i=0;i<vertices.length;i+=6)assertMeshFormat(Math.max(Math.abs(vertices[i]),Math.abs(vertices[i+1]),Math.abs(vertices[i+2]))<=2&&Math.abs(Math.hypot(vertices[i+3],vertices[i+4],vertices[i+5])-1)<.002);
   out[m.name]=mesh;
 }
 return out;
}

const RIG=['helmet','chest','shoulder','greave','guardianCrown','guardianPlate','plinth','crystal'],TEMPLE=['disc','ring','column','facet'];
const DETAIL=["wraithCowl","wraithCowlLow","wraithMantle","wraithMantleLow","wraithSleeve","wraithSleeveLow","heroCuirass","heroCuirassLow","heroHelm","heroHelmLow","guardianCarapace","guardianCarapaceLow","templeColumn","templeColumnLow","altarCrown","altarCrownLow","reliefSeal","reliefSealLow","answerGem","answerGemLow"];
async function read(path,limit,signal){
 if(signal.aborted)fail('cancelled');
 const api=window.StudyVerseAssets;let value;
 if(api){
  if(typeof api.has!=='function'||typeof api.readArrayBuffer!=='function')fail('asset_service');if(!api.has(path))fail('asset_missing');
  const meta=api.getMetadata?.(path);if(meta&&(!Number.isSafeInteger(meta.byteLength)||meta.byteLength<1||meta.byteLength>limit))fail('asset_read');
  try{value=await api.readArrayBuffer(path,{signal});}catch{fail(signal.aborted?'cancelled':'asset_read');}if(meta&&value?.byteLength!==meta.byteLength)fail('asset_read');
 }else if(!window.GameSDK?.module){
  // Development preview served from the game directory only; no remote dependency.
  const response=await fetch('./'+path,{signal,credentials:'same-origin'});if(!response.ok)fail('asset_missing');value=await response.arrayBuffer();
 }else fail('asset_service');
 if(signal.aborted)fail('cancelled');if(!(value instanceof ArrayBuffer)||value.byteLength<1||value.byteLength>limit)fail('asset_read');
 return value;
}
async function readMesh(path,names,signal){
 const bytes=await read(path,MAX_BYTES,signal);
 try{return decodeMeshLibrary(bytes,names);}catch(error){if(error instanceof ArenaStartupError)throw error;fail('mesh');}
}
export async function loadArenaAssets(signal){
 const rig=await readMesh('assets/rig-mesh-library.glb',RIG,signal);
 const temple=await readMesh('assets/temple-mesh-library.glb',TEMPLE,signal);
 const detail=await readMesh('assets/crystal-detail.glb',DETAIL,signal);
 const material=await read('assets/celestial-material-array.bin',262144,signal);if(material.byteLength!==262144)fail('material');
 return {meshes:{...rig,...temple,...detail},material:new Uint8Array(material)};
}
