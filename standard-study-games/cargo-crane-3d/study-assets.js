import {graphicsFailure} from './graphics-errors.js';
// Current GLB format only. Arrays are direct views of owned, validated source bytes.
const BASE=Object.freeze(["study-detail","container-roof","lock-bar","barrier","fork-chassis","fork-body","fork-cab","crane-leg","wheel-base","gantry-beam","spreader","bay-marker","slab","block","trolley","cable","door"]),HIGH=Object.freeze(["study-detail","container-roof","gantry-beam","crane-leg"]);
function check(ok){if(!ok)throw graphicsFailure('asset_integrity','decode','Offline graphics data is invalid. Re-import the complete game.');}
function decode(buffer,names){
 check(buffer instanceof ArrayBuffer&&buffer.byteLength>=28&&buffer.byteLength<=2*1024*1024);
 const d=new DataView(buffer),n=d.getUint32(12,true),bh=20+n,start=bh+8;
 check(d.getUint32(0,true)===0x46546c67&&d.getUint32(4,true)===2&&d.getUint32(8,true)===buffer.byteLength&&n>0&&n<=65536&&n%4===0&&start<=buffer.byteLength&&d.getUint32(16,true)===0x4e4f534a);
 const len=d.getUint32(bh,true);check(d.getUint32(bh+4,true)===0x004e4942&&start+len===buffer.byteLength&&len%4===0);
 const j=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,20,n)));
 check(j.asset?.version==='2.0'&&j.buffers?.length===1&&j.buffers[0].uri===undefined&&j.buffers[0].byteLength===len&&j.meshes?.length===names.length&&j.accessors?.length===names.length*3&&j.bufferViews?.length===names.length*2&&!j.extensionsUsed&&!j.extensionsRequired&&!j.images&&!j.textures&&!j.skins&&!j.animations);
 const result=Object.create(null),used=new Set(),access=new Set();
 for(const m of j.meshes){
  check(names.includes(m.name)&&!Object.hasOwn(result,m.name)&&m.primitives?.length===1);const p=m.primitives[0],ids=[p.attributes?.POSITION,p.attributes?.NORMAL,p.indices];
  check(p.mode===4&&!p.targets&&!p.extensions&&Object.keys(p.attributes??{}).length===2&&new Set(ids).size===3&&ids.every(i=>Number.isInteger(i)&&i>=0&&i<j.accessors.length&&!access.has(i)));ids.forEach(i=>access.add(i));
  const [a,b,c]=ids.map(i=>j.accessors[i]),v=j.bufferViews[a.bufferView],ix=j.bufferViews[c.bufferView];
  check(v&&ix&&a.bufferView===b.bufferView&&a.bufferView!==c.bufferView&&!used.has(a.bufferView)&&!used.has(c.bufferView));used.add(a.bufferView);used.add(c.bufferView);
  check(a.componentType===5126&&b.componentType===5126&&c.componentType===5123&&a.type==='VEC3'&&b.type==='VEC3'&&c.type==='SCALAR'&&[a,b,c].every(x=>!x.sparse&&!x.normalized)&&a.byteOffset===0&&b.byteOffset===12&&(c.byteOffset??0)===0);
  check(Number.isSafeInteger(a.count)&&a.count>=3&&a.count<=8192&&a.count===b.count&&Number.isSafeInteger(c.count)&&c.count>=3&&c.count<=49152&&c.count%3===0&&v.byteStride===24&&ix.byteStride===undefined&&v.byteLength===a.count*24&&ix.byteLength===c.count*2);
  for(const x of [v,ix])check(x.buffer===0&&Number.isSafeInteger(x.byteOffset)&&x.byteOffset>=0&&x.byteOffset%4===0&&x.byteOffset+x.byteLength<=len);
  const vertices=new Float32Array(buffer,start+v.byteOffset,a.count*6),indices=new Uint16Array(buffer,start+ix.byteOffset,c.count);
  for(let k=0;k<vertices.length;k+=6){check(Number.isFinite(vertices[k])&&Number.isFinite(vertices[k+1])&&Number.isFinite(vertices[k+2])&&Math.abs(vertices[k])<=.501&&Math.abs(vertices[k+1])<=.501&&vertices[k+2]>=-.001&&vertices[k+2]<=1.001&&Math.abs(Math.hypot(vertices[k+3],vertices[k+4],vertices[k+5])-1)<.002);}
  for(const index of indices)check(index<a.count);result[m.name]={vertices,indices};
 }
 const ranges=j.bufferViews.map(v=>[v.byteOffset,v.byteOffset+v.byteLength]).sort((a,b)=>a[0]-b[0]);for(let i=1;i<ranges.length;i++)check(ranges[i][0]>=ranges[i-1][1]);return result;
}
async function read(path,limit,signal){
 const api=window.StudyVerseAssets;
 if(signal.aborted)throw graphicsFailure('unknown_error','decode','Graphics preparation was canceled.');
 if(typeof api?.has!=='function'||typeof api?.readArrayBuffer!=='function')throw graphicsFailure('asset_missing','decode','Offline asset service is unavailable. Update StudyVerse and reopen the game.');
 if(!api.has(path))throw graphicsFailure('asset_missing','decode','Required offline graphics are missing. Re-import the complete game.');
 const meta=api.getMetadata?.(path);
 if(meta)check(Number.isSafeInteger(meta.byteLength)&&meta.byteLength>0&&meta.byteLength<=limit);
 let b;try{b=await api.readArrayBuffer(path,{signal,cache:false});}catch{throw graphicsFailure('asset_integrity','decode','Offline graphics could not be read or verified. Reopen or re-import the game.');}
 check(!signal.aborted&&b instanceof ArrayBuffer&&b.byteLength>0&&b.byteLength<=limit&&(!meta||b.byteLength===meta.byteLength));return b;
}
export function sampleMotion(curve,t){const x=Math.max(0,Math.min(1,Number.isFinite(t)?t:0));if(!curve)return x*x*(3-2*x);const at=x*(curve.length-1),i=Math.floor(at),j=Math.min(curve.length-1,i+1);return curve[i]+(curve[j]-curve[i])*(at-i);}
export async function loadStudyAssets(signal,progress){
 const base=decode(await read('assets/study-base.glb',2*1024*1024,signal),BASE);progress(1);
 const high=decode(await read('assets/study-high.glb',2*1024*1024,signal),HIGH);progress(2);
 const b=await read('assets/study-surface.bin',512*1024,signal),d=new DataView(b),size=256,offset=16+size*size*4;
 check(b.byteLength===offset+65*4&&d.getUint32(0,true)===0x32505653&&d.getUint32(4,true)===size&&d.getUint32(8,true)===65&&d.getUint32(12,true)===b.byteLength);
 const pixels=new Uint8Array(b,16,size*size*4),curve=new Float32Array(b,offset,65);for(let i=0;i<65;i++)check(Number.isFinite(curve[i])&&curve[i]>=0&&curve[i]<=1&&(!i||curve[i]>=curve[i-1]));check(curve[0]===0&&curve[64]===1);progress(3);
 const art=await read('assets/operator-ui.svg',65536,signal),svg=new TextDecoder('utf-8',{fatal:true}).decode(art);
 check(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')&&svg.endsWith('</svg>')&&svg.includes('viewBox="0 0 24 240"')&&!/<(?:script|foreignObject|image|use|style|a)\b|\son[a-z]+\s*=|\bhref\s*=|<!/i.test(svg));
 const url=URL.createObjectURL(new Blob([art],{type:'image/svg+xml'}));try{
  // Wait for the actual image load, not only Image.decode(), which is not
  // implemented consistently on every offline WebView. Cancel and bound the wait.
  await new Promise((resolve,reject)=>{
   const image=new Image();let settled=false,timer;
   const finish=error=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',cancel);image.onload=image.onerror=null;if(error)reject(error);else resolve();};
   const cancel=()=>finish(graphicsFailure('unknown_error','decode','Graphics preparation was canceled.'));
   image.onload=()=>finish();image.onerror=()=>finish(graphicsFailure('asset_integrity','decode','Interface artwork could not be loaded. Re-import the complete game.'));
   timer=setTimeout(()=>finish(graphicsFailure('startup_timeout','decode','Interface artwork did not load. Retry launch.')),10000);
   signal.addEventListener('abort',cancel,{once:true});if(signal.aborted){cancel();return;}
   image.src=url;
   if(image.complete&&image.naturalWidth>0)finish();
  });
  progress(4);let disposed=false;return {base,high,size,pixels,curve,url,dispose(){if(!disposed){disposed=true;URL.revokeObjectURL(url);}}};
 }catch(e){URL.revokeObjectURL(url);throw e;}
}
