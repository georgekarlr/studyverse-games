// Narrow reader for the original, self-contained rigid profile library.
// Not a general-purpose glTF loader. The original authored profiles remain canonical.
import {validateAssetMesh} from './arena-assets.js';
const PATH='assets/rig-mesh-library.glb';
const MAX_BYTES=128*1024;
function assertMeshFormat(ok){if(!ok)throw Error('Invalid arena mesh library.');}
function identical(a,b){return a.length===b.length&&a.every((n,i)=>n===b[i]);}
export function decodeRigidMeshLibrary(buffer,original){
 assertMeshFormat(buffer instanceof ArrayBuffer&&buffer.byteLength>=28&&buffer.byteLength<=MAX_BYTES);
 const view=new DataView(buffer),size=buffer.byteLength;
 assertMeshFormat(view.getUint32(0,true)===0x46546c67&&view.getUint32(4,true)===2&&view.getUint32(8,true)===size);
 const jsonSize=view.getUint32(12,true),binHeader=20+jsonSize;
 assertMeshFormat(jsonSize>0&&jsonSize%4===0&&binHeader+8<=size&&view.getUint32(16,true)===0x4e4f534a);
 const binSize=view.getUint32(binHeader,true),binStart=binHeader+8;
 assertMeshFormat(view.getUint32(binHeader+4,true)===0x004e4942&&binSize%4===0&&binStart+binSize===size);
 const doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,20,jsonSize)));
 const names=Object.keys(original);
 assertMeshFormat(doc.asset?.version==='2.0'&&doc.buffers?.length===1&&doc.buffers[0].uri===undefined&&doc.buffers[0].byteLength<=binSize&&binSize-doc.buffers[0].byteLength<=3);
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
   assertMeshFormat(typeof m.name==='string'&&Object.hasOwn(original,m.name)&&!Object.hasOwn(out,m.name)&&m.primitives?.length===1);
   const p=m.primitives[0];assertMeshFormat(p.mode===4&&!p.targets&&!p.extensions&&Object.keys(p.attributes??{}).length===2);
   const pos=accessor(p.attributes.POSITION,5126,'VEC3'),norm=accessor(p.attributes.NORMAL,5126,'VEC3'),idx=accessor(p.indices,5123,'SCALAR');
   assertMeshFormat(pos.count===norm.count&&pos.count<=4096&&idx.count%3===0);
   const vertices=new Float32Array(pos.count*6),indices=new Uint16Array(idx.count);
   for(let i=0;i<pos.count;i++)for(let k=0;k<3;k++){vertices[i*6+k]=view.getFloat32(pos.start+i*pos.stride+k*4,true);vertices[i*6+3+k]=view.getFloat32(norm.start+i*norm.stride+k*4,true);}
   for(let i=0;i<idx.count;i++)indices[i]=view.getUint16(idx.start+i*idx.stride,true);
   const mesh={vertices,indices},expected=original[m.name];
   // Exact numeric equality prevents a malformed or altered optional asset from changing the art.
   assertMeshFormat(validateAssetMesh(mesh)&&identical(vertices,expected.vertices)&&identical(indices,expected.indices));
   out[m.name]=mesh;
 }
 return out;
}
export async function loadRigidMeshLibrary(original,signal){
 const api=window.StudyVerseAssets;
 if(!api?.has?.(PATH)||typeof api.readArrayBuffer!=='function')return null;
 const metadata=api.getMetadata?.(PATH);
 if(metadata&&(!Number.isSafeInteger(metadata.byteLength)||metadata.byteLength>MAX_BYTES))return null;
 const bytes=await api.readArrayBuffer(PATH,{signal});
 if(signal.aborted)return null;
 return decodeRigidMeshLibrary(bytes,original);
}
