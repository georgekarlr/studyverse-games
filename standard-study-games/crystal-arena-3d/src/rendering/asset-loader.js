// Strict local rigid mesh libraries; no procedural substitute or alternate renderer.
const MAX_BYTES=512*1024;
function require(ok){if(!ok)throw Error('Invalid arena mesh library.');}
export function decodeMeshLibrary(buffer,names){
 require(buffer instanceof ArrayBuffer&&buffer.byteLength>=28&&buffer.byteLength<=MAX_BYTES);
 const view=new DataView(buffer),size=buffer.byteLength;
 require(view.getUint32(0,true)===0x46546c67&&view.getUint32(4,true)===2&&view.getUint32(8,true)===size);
 const jsonSize=view.getUint32(12,true),binHeader=20+jsonSize;
 require(jsonSize>0&&jsonSize%4===0&&binHeader+8<=size&&view.getUint32(16,true)===0x4e4f534a);
 const binSize=view.getUint32(binHeader,true),binStart=binHeader+8;
 require(view.getUint32(binHeader+4,true)===0x004e4942&&binSize%4===0&&binStart+binSize===size);
 const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,20,jsonSize)));
 require(doc.asset?.version==='2.0'&&doc.buffers?.length===1&&doc.buffers[0].uri===undefined&&Number.isSafeInteger(doc.buffers[0].byteLength)&&doc.buffers[0].byteLength>0&&doc.buffers[0].byteLength<=binSize&&binSize-doc.buffers[0].byteLength<=3);
 require(doc.meshes?.length===names.length&&doc.accessors?.length===names.length*3&&doc.bufferViews?.length===names.length*2);
 require(!doc.extensionsUsed&&!doc.extensionsRequired&&!doc.images&&!doc.textures&&!doc.skins&&!doc.animations);
 function accessor(index,component,type){
   require(Number.isInteger(index)&&index>=0&&index<doc.accessors.length);
   const a=doc.accessors[index],v=doc.bufferViews[a.bufferView],width=component===5126?4:2;
   require(a.componentType===component&&a.type===type&&!a.sparse&&!a.normalized&&v&&v.buffer===0&&Number.isInteger(a.count)&&a.count>0&&a.count<=24576);
   const start=v.byteOffset??0,relative=a.byteOffset??0,bytes=width*(type==='VEC3'?3:1),stride=v.byteStride??bytes;
   require([start,relative,v.byteLength,stride].every(Number.isSafeInteger)&&start>=0&&relative>=0&&v.byteLength>0&&stride>=bytes&&start+v.byteLength<=doc.buffers[0].byteLength&&relative+(a.count-1)*stride+bytes<=v.byteLength);
   return {count:a.count,start:binStart+start+relative,stride};
 }
 const out=Object.create(null);
 for(const m of doc.meshes){
   require(typeof m.name==='string'&&names.includes(m.name)&&!Object.hasOwn(out,m.name)&&m.primitives?.length===1);
   const p=m.primitives[0];require(p.mode===4&&!p.targets&&!p.extensions&&Object.keys(p.attributes??{}).length===2);
   const pos=accessor(p.attributes.POSITION,5126,'VEC3'),norm=accessor(p.attributes.NORMAL,5126,'VEC3'),idx=accessor(p.indices,5123,'SCALAR');
   require(pos.count===norm.count&&pos.count<=4096&&idx.count%3===0);
   const vertices=new Float32Array(pos.count*6),indices=new Uint16Array(idx.count);
   for(let i=0;i<pos.count;i++)for(let k=0;k<3;k++){vertices[i*6+k]=view.getFloat32(pos.start+i*pos.stride+k*4,true);vertices[i*6+3+k]=view.getFloat32(norm.start+i*norm.stride+k*4,true);}
   for(let i=0;i<idx.count;i++)indices[i]=view.getUint16(idx.start+i*idx.stride,true);
   const mesh={vertices,indices};
   require(vertices.every(Number.isFinite)&&indices.every(i=>i<pos.count));
   for(let i=0;i<vertices.length;i+=6)require(Math.max(Math.abs(vertices[i]),Math.abs(vertices[i+1]),Math.abs(vertices[i+2]))<=2&&Math.abs(Math.hypot(vertices[i+3],vertices[i+4],vertices[i+5])-1)<.002);
   out[m.name]=mesh;
 }
 return out;
}

const RIG=['helmet','chest','shoulder','greave','guardianCrown','guardianPlate','plinth','crystal'],TEMPLE=['disc','ring','column','facet'];
const DETAIL=["wraithCowl","wraithCowlLow","wraithMantle","wraithMantleLow","wraithSleeve","wraithSleeveLow","heroCuirass","heroCuirassLow","heroHelm","heroHelmLow","guardianCarapace","guardianCarapaceLow","templeColumn","templeColumnLow","altarCrown","altarCrownLow","reliefSeal","reliefSealLow","answerGem","answerGemLow"];
async function read(path,limit,signal){
 if(signal.aborted)throw Error('Graphics loading cancelled.');
 const api=window.StudyVerseAssets;let value;
 if(api){
  if(!api.has?.(path)||typeof api.readArrayBuffer!=='function')throw Error('Required offline graphics are missing.');
  const meta=api.getMetadata?.(path);if(meta&&(!Number.isSafeInteger(meta.byteLength)||meta.byteLength<1||meta.byteLength>limit))throw Error('Invalid offline graphics size.');
  value=await api.readArrayBuffer(path,{signal});if(meta&&value?.byteLength!==meta.byteLength)throw Error('Incomplete offline graphics.');
 }else if(!window.GameSDK?.module){
  // Development preview served from the game directory only; no remote dependency.
  const response=await fetch('./'+path,{signal,credentials:'same-origin'});if(!response.ok)throw Error('Required offline graphics are missing.');value=await response.arrayBuffer();
 }else throw Error('StudyVerse offline asset service is unavailable.');
 if(signal.aborted||!(value instanceof ArrayBuffer)||value.byteLength<1||value.byteLength>limit)throw Error('Invalid offline graphics.');
 return value;
}
export async function loadArenaAssets(signal){
 const rig=decodeMeshLibrary(await read('assets/rig-mesh-library.glb',512*1024,signal),RIG);
 const temple=decodeMeshLibrary(await read('assets/temple-mesh-library.glb',512*1024,signal),TEMPLE);
 const detail=decodeMeshLibrary(await read('assets/crystal-detail.glb',512*1024,signal),DETAIL);
 const material=await read('assets/celestial-material-array.bin',262144,signal);if(material.byteLength!==262144)throw Error('Incomplete arena materials.');
 return {meshes:{...rig,...temple,...detail},material:new Uint8Array(material)};
}
