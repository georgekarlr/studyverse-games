import {loadVisibility} from '../../visibility.js';
import {ArenaStartupError,fail} from '../arena-errors.js';
import {OBJECTS,PACKAGES} from './asset-manifest.js';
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
 const resident=new Set(['heroLow','golemLow','platform11','floorSealLow','floorFacet','goldRing',
  'shadow','target','sessionCollectible','pulseLow','pulseImpact','waveBoundary','fireballReducedLow',
  'hazardImpact','protection','dashEffect','dashEffectReduced','blinkEffect','blinkEffectReduced','dashTrail']);
 const meshes=Object.create(null),total=Object.values(PACKAGES).reduce((n,p)=>n+p.pages.length,0)+1;let done=0;
 for(const [key,pkg] of Object.entries(PACKAGES))for(const page of pkg.pages){
  const bytes=await read(page.path,page.bytes,signal);if(bytes.byteLength!==page.bytes)fail('mesh');let offset=0;
  for(const name of page.variants){const desc=OBJECTS[name];if(!desc||desc.package!==key||desc.path!==page.path||desc.offset!==offset||Object.hasOwn(meshes,name))fail('mesh');try{if(resident.has(name))meshes[name]=decodeObject(bytes,desc);}catch(e){if(e instanceof ArenaStartupError)throw e;fail('mesh');}offset+=desc.bytes;}
  if(offset!==page.bytes)fail('mesh');onProgress(++done,total);
 }
 if(Object.keys(meshes).length!==resident.size)fail('mesh');
 const material=await read('assets/celestial-material-array.bin',262144,signal);if(material.byteLength!==262144)fail('material');onProgress(++done,total);
 return {visibility,meshes,material:new Uint8Array(material)};
}
