import {viewProjection} from './math3d.js';
export function createArenaCamera(){
  const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let x=0,z=1,distance=0,last=null;
  function frame(view,width,height){
    const a=view.player,b=view.boss,aspect=Math.max(.25,width/height);
    const dt=last===null?0:Math.min(.1,Math.max(0,view.elapsed-last));
    const follow=last===null?1:1-Math.exp(-dt*9);
    last=view.elapsed;
    x+=((a.x+b.x)*.5-x)*follow;
    z+=((a.z+b.z)*.5-z)*follow;
    const fit=Math.max(11,Math.abs(a.z-b.z)*1.15+7,(Math.abs(a.x-b.x)+5.25)/aspect);
    distance=distance<fit?fit:distance+(fit-distance)*follow*.4;
    const eye=[x,distance*.86,z+distance*.66];
    return {eye,vp:viewProjection(eye,[x,.82,z],aspect),reduced};
  }
  return {frame};
}
