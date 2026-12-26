import {viewProjection} from './math3d.js';
// Use the same interpolated pose and projection as the visible Warden.
function target(vp,boss,aspect){
  const x=boss.x,z=boss.z,y=1.58;
  const w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
  if(w<=0)return null;
  const rx=vp[0]*1.48/(2*w);
  return {x:.5+(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])/(2*w),
    y:.5-(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])/(2*w),rx,ry:rx*aspect*1.28};
}
export function createArenaCamera(){
  const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let x=0,z=1,distance=0,last=null;
  function frame(view,width,height){
    const a=view.player,b=view.boss,aspect=Math.max(.25,width/height);
    const dt=last===null?0:Math.min(.1,Math.max(0,view.elapsed-last));
    const follow=last===null?1:1-Math.exp(-dt*9);
    last=view.elapsed;
    x+=((a.x+b.x)*.5-x)*follow;
    z+=((a.z+b.z)*.5-1.55-z)*follow;
    const fit=Math.max(12.1,Math.abs(a.z-b.z)*1.15+7,(Math.abs(a.x-b.x)+5.25)/aspect);
    distance=distance<fit?fit:distance+(fit-distance)*follow*.4;
    const eye=[x,distance*.86,z+distance*.66];
    const vp=viewProjection(eye,[x,.82,z],aspect);
    return {eye,vp,reduced,aim:target(vp,b,aspect)};
  }
  return {frame,resetClock(){last=null;}};
}
