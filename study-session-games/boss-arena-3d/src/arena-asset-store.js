import {COMPOSITE_FILES,COMPOSITE_KEYS,decodeCompositeAsset} from './arena-composite-format.js';
import {decodeShieldAsset} from './arena-shield-asset.js';
import {BASE_NAMES,DETAIL_NAMES,decodeMeshLibrary} from './arena-mesh-library.js';
async function read(path,limit,signal){
 const api=window.StudyVerseAssets;
 if(signal.aborted||!api?.has?.(path)||typeof api.readArrayBuffer!=='function')throw Error('Required arena resources are missing.');
 const meta=api.getMetadata?.(path);if(meta&&(!Number.isSafeInteger(meta.byteLength)||meta.byteLength<1||meta.byteLength>limit))throw Error('Invalid arena resource size.');
 const bytes=await api.readArrayBuffer(path,{signal,cache:false});
 if(signal.aborted||!(bytes instanceof ArrayBuffer)||!bytes.byteLength||bytes.byteLength>limit||(meta&&bytes.byteLength!==meta.byteLength))throw Error('Arena resource read failed.');return bytes;
}
export async function loadArenaAssets(signal,onProgress=()=>{}){
 const base=decodeMeshLibrary(await read('assets/celestial-base.glb',512*1024,signal),BASE_NAMES);onProgress(1,15);
 const high=decodeMeshLibrary(await read('assets/celestial-rigid-detail.glb',512*1024,signal),DETAIL_NAMES);onProgress(2,15);
 let environment=null;try{environment=decodeCompositeAsset(await read('assets/'+COMPOSITE_FILES.environment,8*1024*1024,signal),'environment');}catch{if(signal.aborted)throw Error('Arena loading canceled.');}
 const material=environment?.material||new Uint8Array(await read('assets/celestial-material-array.bin',320*1024,signal));if(material.byteLength!==256*256*5)throw Error('Invalid arena material data.');onProgress(3,15);
 const art=await read('assets/celestial-ui.svg',64*1024,signal),svg=new TextDecoder('utf-8',{fatal:true}).decode(art);
 if(!svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')||!svg.endsWith('</svg>')||!svg.includes('viewBox="0 0 24 360"')||/<(?:script|foreignObject|image|use|style|a)\b|\son[a-z]+\s*=|\bhref\s*=|<!/i.test(svg))throw Error('Invalid arena interface artwork.');
 onProgress(4,15);
 const hud=await read('assets/celestial-hud.svg',64*1024,signal),hudSvg=new TextDecoder('utf-8',{fatal:true}).decode(hud);
 if(!hudSvg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')||!hudSvg.endsWith('</svg>')||!hudSvg.includes('viewBox="0 0 24 264"')||/<(?:script|foreignObject|image|use|style|a)\b|\son[a-z]+\s*=|\bhref\s*=|<!/i.test(hudSvg))throw Error('Invalid arena HUD artwork.');
 onProgress(5,15);let shield=null;
 // Optional cosmetic asset: missing/invalid packages retain opaque cues.
 let shieldGeometry=null;try{shieldGeometry=await read('assets/celestial-shield.glb',16*1024,signal);}catch{if(signal.aborted)throw Error('Arena loading canceled.');}
 onProgress(6,15);
 try{if(shieldGeometry)shield=decodeShieldAsset(shieldGeometry,await read('assets/celestial-shield-mask.bin',256*256,signal));}catch{if(signal.aborted)throw Error('Arena loading canceled.');}
 onProgress(7,15);const composites=Object.create(null);if(environment)composites.environment=environment;
 for(let i=0;i<COMPOSITE_KEYS.length;i++){const kind=COMPOSITE_KEYS[i];if(kind==='environment'){onProgress(8+i,15);continue;}try{composites[kind]=decodeCompositeAsset(await read('assets/'+COMPOSITE_FILES[kind],8*1024*1024,signal),kind);}catch{if(signal.aborted)throw Error('Arena loading canceled.');}onProgress(8+i,15);}
 if(signal.aborted)throw Error('Arena loading canceled.');
 const uiUrl=URL.createObjectURL(new Blob([art],{type:'image/svg+xml'})),hudUrl=URL.createObjectURL(new Blob([hud],{type:'image/svg+xml'}));onProgress(15,15);
 let disposed=false;return {base,high,shield,composites,material:{bytes:material,size:256},uiUrl,hudUrl,dispose(){if(disposed)return;disposed=true;URL.revokeObjectURL(uiUrl);URL.revokeObjectURL(hudUrl);}};
}
