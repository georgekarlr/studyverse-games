import {loadVisibility} from '../../visibility.js';
import {fail} from '../arena-errors.js';
import {OBJECTS} from './asset-manifest.js';
import {decodeObject} from './composite-format.js';
async function read(path,limit,signal){
 if(signal.aborted)fail('cancelled');
 const api=window.StudyVerseAssets;let value;
 if(api){
  if(typeof api.has!=='function'||typeof api.readArrayBuffer!=='function')fail('asset_service');if(!api.has(path))fail('asset_missing');
  const meta=api.getMetadata?.(path);if(meta&&(!Number.isSafeInteger(meta.byteLength)||meta.byteLength<1||meta.byteLength>limit))fail('asset_read');
  try{value=await api.readArrayBuffer(path,{signal,cache:false});}catch{fail(signal.aborted?'cancelled':'asset_read');}if(meta&&value?.byteLength!==meta.byteLength)fail('asset_read');
 }else fail('asset_service');
 if(signal.aborted)fail('cancelled');if(!(value instanceof ArrayBuffer)||value.byteLength<1||value.byteLength>limit)fail('asset_read');
 return value;
}

export async function loadArenaAssets(signal,onProgress=()=>{}){
 const api=window.StudyVerseAssets;
 if(!api?.has||!api.instantiateWasm)fail('asset_service');
 if(!api.has('assets/visibility.wasm')&&!api.has('assets/vector.wasm'))fail('asset_missing');
 let visibility;
 try{visibility=await loadVisibility();}catch{fail(signal.aborted?'cancelled':'wasm');}
 const meshes=Object.create(null),entries=Object.entries(OBJECTS);
 const total=entries.reduce((n,[,d])=>n+1+Number(!!d.motion),1);
 let done=0;
 async function asset(desc){
  const buffer=await read(desc.path,desc.bytes,signal);
  if(buffer.byteLength!==desc.bytes)fail('mesh');
  onProgress(++done,total);
  return buffer;
 }
 for(const [name,desc] of entries){
  const model=await asset(desc),motion=desc.motion?await asset(desc.motion):null;
  try{meshes[name]=decodeObject(model,desc,motion);}catch{fail('mesh');}
 }
 const material=await read('assets/celestial-material-array.bin',262144,signal);if(material.byteLength!==262144)fail('material');onProgress(++done,total);
 return {visibility,meshes,material:new Uint8Array(material)};
}
