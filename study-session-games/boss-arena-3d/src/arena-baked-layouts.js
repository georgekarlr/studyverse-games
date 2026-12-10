// BAR1 is a project-local native rigid layout format, not glTF or executable code.
// Only the hero and current guardian phase are retained. The shader still uses
// original local coordinates, current poses and material values.
const MAX_BYTES=4*1024*1024,MAX_PARTS=96,MAX_VERTICES=65535;
const SHAPES=new Set(['engravedSeal','templeFiligree','crystalMount','ball','facet','column','spike','ring','floor','helmet','chest','shoulder','greave','guardianCrown','guardianPlate','plinth','crystal','energyArc']);
const PATHS=Object.freeze({environment:'assets/celestial-temple-layouts.bin',hero:'assets/hero-rigid-layouts.bin',1:'assets/guardian-phase-1-layouts.bin',2:'assets/guardian-phase-2-layouts.bin',3:'assets/guardian-phase-3-layouts.bin'});
const littleEndian=new Uint8Array(new Uint16Array([1]).buffer)[0]===1;
function requireLayout(ok){if(!ok)throw Error('Invalid arena baked geometry.');}
export function readBakedLayouts(buffer){
 requireLayout(littleEndian&&buffer instanceof ArrayBuffer&&buffer.byteLength>=16&&buffer.byteLength<=MAX_BYTES);
 const v=new DataView(buffer),total=buffer.byteLength;
 requireLayout(v.getUint32(0,true)===0x31524142&&v.getUint32(4,true)===1&&v.getUint32(12,true)===total);
 const count=v.getUint32(8,true);requireLayout(count>=1&&count<=24);
 const records=new Map();let at=16;
 for(let i=0;i<count;i++){
   requireLayout(at+16<=total);
   const length=v.getUint32(at,true),vertices=v.getUint32(at+4,true),indices=v.getUint32(at+8,true),size=v.getUint32(at+12,true);
   requireLayout(length>=1&&length<=2048&&vertices>=1&&vertices<=MAX_VERTICES&&indices>=3&&indices%3===0&&indices<=MAX_BYTES/2);
   const start=at+16+((length+3)&~3),indexStart=start+vertices*28,end=indexStart+((indices*2+3)&~3);
   requireLayout(end===at+size&&end<=total);
   const key=new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,at+16,length)),shapes=key.split('|');
   requireLayout(shapes.length>=2&&shapes.length<=MAX_PARTS&&shapes.every(s=>SHAPES.has(s))&&!records.has(key));
   records.set(key,{shapes,vertices:new Float32Array(buffer,start,vertices*7),indices:new Uint16Array(buffer,indexStart,indices),checked:false});
   at=end;
 }
 requireLayout(at===total);
 return records;
}
// Independently compare each original source part without allocating a duplicate
// assembled layout. Tiny floating-point tolerance covers cross-engine trig rounding.
function matchesOriginal(record,geometry){
 let vertex=0,index=0;
 for(let part=0;part<record.shapes.length;part++){
   const g=geometry[record.shapes[part]];if(!g)return false;
   const base=vertex;
   for(let i=0;i<g.vertices.length;i+=6){
     if(vertex*7+6>=record.vertices.length||record.vertices[vertex*7+6]!==part)return false;
     for(let k=0;k<6;k++){const x=record.vertices[vertex*7+k],y=g.vertices[i+k];if(!Number.isFinite(x)||Math.abs(x-y)>2e-7)return false;}
     vertex++;
   }
   for(const n of g.indices){if(index>=record.indices.length||record.indices[index++]!==base+n)return false;}
 }
 return vertex*7===record.vertices.length&&index===record.indices.length;
}
export function createBakedLayoutSource(){
 let closed=false,phase=0;const active=new Map();
 function release(key){const entry=active.get(key);if(!entry)return;active.delete(key);entry.abort.abort();entry.records?.clear();}
 function request(key){
   if(closed||active.has(key)||!Object.hasOwn(PATHS,key))return;
   const entry={abort:new AbortController(),pending:false,records:null};active.set(key,entry);
   const api=window.StudyVerseAssets,path=PATHS[key];
   try{
     if(!api?.has?.(path)||typeof api.readArrayBuffer!=='function')return;
     const meta=api.getMetadata?.(path);if(meta&&(!Number.isSafeInteger(meta.byteLength)||meta.byteLength<16||meta.byteLength>MAX_BYTES))return;
   }catch{return;}
   entry.pending=true;
   void Promise.resolve().then(()=>api.readArrayBuffer(path,{signal:entry.abort.signal})).then(bytes=>{
     if(!closed&&active.get(key)===entry&&!entry.abort.signal.aborted)entry.records=readBakedLayouts(bytes);
   }).catch(()=>{}).finally(()=>{entry.pending=false;});
 }
 function selectPhase(next){
   const n=next===2||next===3?next:1;
   if(n!==phase){if(phase)release(phase);phase=n;request(phase);}
   request('hero');request('environment');
 }
 function lookup(group,key,geometry){
   const record=active.get(group)?.records?.get(key);
   if(!record)return null;
   if(!record.checked){if(!matchesOriginal(record,geometry)){active.get(group).records.delete(key);return null;}record.checked=true;}
   return record;
 }
 return {selectPhase,lookup,pending:group=>Boolean(active.get(group)?.pending),dispose(){if(closed)return;closed=true;for(const key of [...active.keys()])release(key);}};
}
