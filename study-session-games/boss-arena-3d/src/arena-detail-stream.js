import {loadDetailedMeshes} from './arena-mesh-lod.js';
// Keep at most one high-detail CPU read in flight. Low/Medium release optional geometry.
export function createDetailStream(){
 let closed=false,enabled=false,attempted=false,controller=null,meshes=null,frames=0;
 return {
  select(wanted){
   if(closed)return;
   if(!wanted){if(enabled){controller?.abort();controller=null;meshes=null;attempted=false;frames=0;}enabled=false;return;}
   enabled=true;if(attempted||++frames<20)return;
   attempted=true;const c=new AbortController();controller=c;
   void loadDetailedMeshes(c.signal).then(value=>{if(!closed&&enabled&&controller===c&&!c.signal.aborted)meshes=value;}).catch(()=>{});
  },
  view:()=>meshes,
  dispose(){closed=true;controller?.abort();controller=null;meshes=null;}
 };
}
