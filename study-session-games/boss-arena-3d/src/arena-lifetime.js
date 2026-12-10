// Own session resources in acquisition order and release them in reverse.
// A failing disposer must not prevent the rest from being released.
export function createArenaLifetime(){
 const cleanups=[];let closed=false;
 function own(cleanup){
   if(typeof cleanup!=='function')return;
   if(closed){try{cleanup();}catch{}return;}
   cleanups.push(cleanup);
 }
 function listen(target,type,listener,options){
   target.addEventListener(type,listener,options);
   own(()=>target.removeEventListener(type,listener,options));
 }
 return {own,listen,dispose(){if(closed)return;closed=true;for(let i=cleanups.length-1;i>=0;i--){try{cleanups[i]();}catch{}}cleanups.length=0;}};
}
