import {loadVisibility} from '../../visibility.js';
import {fail} from '../arena-errors.js';
import {OBJECTS} from './asset-manifest.js';
import {decodeObject} from './composite-format.js';
// Large reads yield between verified chunks. Small assets stay on the single
// request path. A failed range must not be retried against another revision.
async function read(path,limit,signal,ranges){
 if(signal.aborted)fail('cancelled');
 const api=window.StudyVerseAssets;let value;
 if(api){
  if(typeof api.has!=='function'||typeof api.readArrayBuffer!=='function')fail('asset_service');if(!api.has(path))fail('asset_missing');
  const meta=api.getMetadata?.(path);if(meta&&(!Number.isSafeInteger(meta.byteLength)||meta.byteLength<1||meta.byteLength>limit))fail('asset_read');
  try{
   if(ranges&&limit>=256*1024&&meta?.byteLength===limit){
    const output=new Uint8Array(limit);
    for(let offset=0;offset<limit;offset+=131072){
     const length=Math.min(limit-offset,131072);
     const part=await api.readRange(path,offset,length,{signal});
     if(part.byteLength!==length)fail('asset_read');
     output.set(part,offset);
    }
    value=output.buffer;
   }else value=await api.readArrayBuffer(path,{signal,cache:false});
  }catch{fail(signal.aborted?'cancelled':'asset_read');}if(meta&&value?.byteLength!==meta.byteLength)fail('asset_read');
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
 let done=0,cursor=0;
 const ranges=!!api.readRange&&api.getStats?.().v2RangeSupported;
 const jobs=new AbortController(),abort=()=>jobs.abort();
 signal.addEventListener('abort',abort,{once:true});
 if(signal.aborted)abort();
 async function asset(desc){
  const buffer=await read(desc.path,desc.bytes,jobs.signal,ranges);
  if(buffer.byteLength!==desc.bytes)fail('mesh');
  onProgress(++done,total);
  return buffer;
 }
 let material;
 // Two bounded lanes overlap asset delivery with decoding. Keep the atlas
 // independent of model order and publish only after the entire set validates.
 async function lane(){
  while(cursor<=entries.length){
   const index=cursor++;
   if(index===0){
    const data=await read('assets/celestial-material-array.bin',262144,jobs.signal,ranges);
    if(data.byteLength!==262144)fail('material');
    material=new Uint8Array(data);onProgress(++done,total);continue;
   }
   const [name,desc]=entries[index-1];
   const model=await asset(desc),motion=desc.motion?await asset(desc.motion):null;
   try{meshes[name]=decodeObject(model,desc,motion);}catch{fail('mesh');}
  }
 }
 try{
  await Promise.all([lane(),lane()]);
  if(signal.aborted)fail('cancelled');
  // Preserve authored draw order regardless of which request finished first.
  const ordered=Object.create(null);
  for(const [name] of entries)ordered[name]=meshes[name];
  return {visibility,meshes:ordered,material};
 }finally{abort();signal.removeEventListener('abort',abort);}
}
