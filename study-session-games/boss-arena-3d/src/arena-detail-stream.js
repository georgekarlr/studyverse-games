import {loadDetailedMeshes} from './arena-mesh-lod.js';
// One cancellable CPU read per quality residency interval; upload is deferred to the renderer.
export function createDetailStream(){
 let closed=false,enabled=false,attempted=false,controller=null,meshes=null;
 return {
  select(wanted){
   if(closed||wanted===enabled)return;enabled=wanted;
   if(!wanted){controller?.abort();controller=null;meshes=null;attempted=false;return;}
   if(attempted)return;attempted=true;const c=new AbortController();controller=c;
   void loadDetailedMeshes(c.signal).then(value=>{if(!closed&&enabled&&controller===c&&!c.signal.aborted)meshes=value;}).catch(()=>{});
  },
  view:()=>meshes,
  dispose(){closed=true;controller?.abort();controller=null;meshes=null;}
 };
}
