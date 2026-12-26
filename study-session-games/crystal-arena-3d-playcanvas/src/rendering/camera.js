import {viewProjection} from './math3d.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function createArenaCamera(){
 let mode='follow',zoom=100,reduced=Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),last=null,anchor=null,respawnSerial=-1;
 function set(next){if(['follow','wide','overhead'].includes(next.mode))mode=next.mode;if(Number.isFinite(next.zoom))zoom=clamp(next.zoom,80,140);if(typeof next.reduced==='boolean')reduced=next.reduced;anchor=null;}
 function frame(view,width,height){
  const aspect=Math.max(.25,width/Math.max(1,height)),r=view.layout.radius,p=view.player,t=view.elapsed,dt=last===null?0:clamp(t-last,0,.1);last=t;
  const follow=mode==='follow',top=mode==='overhead',portrait=aspect<.85;
  const center=follow?{x:p.x*.65,z:p.z*.65}:{x:0,z:0};
  if(!anchor||reduced||respawnSerial!==p.respawnSerial)anchor={...center};else{const a=1-Math.exp(-8*dt);anchor.x+=(center.x-anchor.x)*a;anchor.z+=(center.z-anchor.z)*a;}
  respawnSerial=p.respawnSerial;
  const distance=(follow?Math.max(8.6,r*.83)*(portrait?1.24:1):r*Math.max(2.35,2.20/aspect))*zoom/100;
  const target=[anchor.x,follow?.6:0,anchor.z],eye=[anchor.x,distance*(top?1.12:follow?.80:.88),anchor.z+distance*(top?.07:follow?.70:.62)];
  return {eye,target,vp:viewProjection(eye,target,aspect),reduced};
 }
 return {set,view:()=>({mode,zoom,reduced}),frame};
}
export function projectLabel(vp,x,y,z,width,height){
 const a=vp[0]*x+vp[4]*y+vp[8]*z+vp[12],b=vp[1]*x+vp[5]*y+vp[9]*z+vp[13],w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
 if(w<=0)return null;const nx=a/w,ny=b/w;if(Math.abs(nx)>1.05||Math.abs(ny)>1.05)return null;return {x:(nx+1)*width*.5,y:(1-ny)*height*.5};
}
