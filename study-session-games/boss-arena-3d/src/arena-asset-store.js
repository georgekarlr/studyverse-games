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
 const base=decodeMeshLibrary(await read('assets/celestial-base.glb',512*1024,signal),BASE_NAMES);onProgress(1,6);
 const high=decodeMeshLibrary(await read('assets/celestial-rigid-detail.glb',512*1024,signal),DETAIL_NAMES);onProgress(2,6);
 const material=await read('assets/celestial-material-array.bin',320*1024,signal);if(material.byteLength!==256*256*5)throw Error('Invalid arena material data.');onProgress(3,6);
 const art=await read('assets/celestial-ui.svg',64*1024,signal),svg=new TextDecoder('utf-8',{fatal:true}).decode(art);
 if(!svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')||!svg.endsWith('</svg>')||!svg.includes('viewBox="0 0 24 360"')||/<(?:script|foreignObject|image|use|style|a)\b|\son[a-z]+\s*=|\bhref\s*=|<!/i.test(svg))throw Error('Invalid arena interface artwork.');
 onProgress(4,6);
 const hud=await read('assets/celestial-hud.svg',64*1024,signal),hudSvg=new TextDecoder('utf-8',{fatal:true}).decode(hud);
 if(!hudSvg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')||!hudSvg.endsWith('</svg>')||!hudSvg.includes('viewBox="0 0 24 264"')||/<(?:script|foreignObject|image|use|style|a)\b|\son[a-z]+\s*=|\bhref\s*=|<!/i.test(hudSvg))throw Error('Invalid arena HUD artwork.');
 onProgress(5,6);let shield=null;
 // Optional cosmetic asset: missing/invalid packages retain opaque cues.
 try{shield=decodeShieldAsset(await read('assets/celestial-shield.glb',192*1024,signal));}catch{if(signal.aborted)throw Error('Arena loading canceled.');}
 if(signal.aborted)throw Error('Arena loading canceled.');
 const uiUrl=URL.createObjectURL(new Blob([art],{type:'image/svg+xml'})),hudUrl=URL.createObjectURL(new Blob([hud],{type:'image/svg+xml'}));onProgress(6,6);
 let disposed=false;return {base,high,shield,material:{bytes:new Uint8Array(material),size:256},uiUrl,hudUrl,dispose(){if(disposed)return;disposed=true;URL.revokeObjectURL(uiUrl);URL.revokeObjectURL(hudUrl);}};
}
