import {loadDetailedMeshes} from './arena-mesh-lod.js';
// One read owns the in-flight slot until it settles, even if aborted.
// A quality downgrade discards decoded detail and invalidates the current request.
export function createDetailStream(){
 let closed=false,enabled=false,attempted=false,flight=null,meshes=null,frames=0,generation=0;
 function start(){
  if(closed||!enabled||attempted||flight||frames<20)return;
  attempted=true;
  const entry={controller:new AbortController(),generation};flight=entry;
  void Promise.resolve().then(()=>loadDetailedMeshes(entry.controller.signal)).then(value=>{
   if(!closed&&enabled&&flight===entry&&entry.generation===generation&&!entry.controller.signal.aborted)meshes=value;
  }).catch(()=>{}).finally(()=>{if(flight===entry)flight=null;});
 }
 return {
  select(wanted){
   if(closed)return;
   if(!wanted){
    if(enabled){generation++;flight?.controller.abort();meshes=null;attempted=false;frames=0;}
    enabled=false;return;
   }
   enabled=true;frames=Math.min(20,frames+1);start();
  },
  view:()=>meshes,
  dispose(){if(closed)return;closed=true;enabled=false;generation++;flight?.controller.abort();meshes=null;}
 };
}
