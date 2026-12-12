import {CORE_RADIUS,distance} from './arena-layout.js';
// Passive, non-attacking magical constructs. All timers are simulation time.
export const GOLEM_RULES=Object.freeze({hits:5,range:3.4,cooldown:.26,patrolSpeed:1.15,fleeSpeed:2.1,fleeRange:4.1,retreat:2.2,grace:.65,inner:CORE_RADIUS+.85,margin:.62});
const R=GOLEM_RULES;
export function boundGolem(p,layout,slot=0){
 const d=Math.hypot(p.x,p.z),a=d>.00001?Math.atan2(p.z,p.x):slot*2.399963,r=Math.max(R.inner,Math.min(layout.waveRadius-R.margin,d));
 return {x:Math.cos(a)*r,z:Math.sin(a)*r};
}
export function resetGolem(c,clock,retreat=false){
 c.heading=Math.atan2(-c.z,c.x);c.gait=0;c.flashUntil=0;c.retreatUntil=retreat?clock+R.retreat:0;
}
export function moveGolem(c,player,dt,clock,layout,neighbors){
 const d=distance(c,player),flee=d<R.fleeRange||clock<c.retreatUntil,radial=Math.atan2(c.z,c.x),side=c.slot%2?1:-1;
 const patrol=radial+side*Math.PI/2+Math.sin(clock*.7+c.slot*.81)*.3;
 let desired=flee?(d>.001?Math.atan2(c.z-player.z,c.x-player.x):radial):patrol;
 let dx=0,dz=0;
 for(const o of neighbors){if(o===c)continue;const x=c.x-o.x,z=c.z-o.z,s=x*x+z*z;if(s>1e-6&&s<1.15*1.15){const k=(1.15-Math.sqrt(s))/Math.sqrt(s);dx+=x*k;dz+=z*k;}}
 const sep=Math.hypot(dx,dz);if(sep>.001){const w=Math.min(.65,sep*.42);desired=Math.atan2(Math.sin(desired)+dz/sep*w,Math.cos(desired)+dx/sep*w);}
 const step=(flee?R.fleeSpeed:R.patrolSpeed)*dt;let best=null,score=-Infinity;
 for(const offset of [0,.65,-.65,1.3,-1.3,Math.PI/2,-Math.PI/2,Math.PI]){
  const a=desired+offset,q={x:c.x+Math.cos(a)*step,z:c.z+Math.sin(a)*step},rr=Math.hypot(q.x,q.z);
  if(rr<R.inner||rr>layout.waveRadius-R.margin)continue;
  if(layout.holders?.some(h=>distance(q,h)<1.05&&distance(q,h)<distance(c,h)))continue;
  const value=(flee?(distance(q,player)-d)/Math.max(step,.00001)*2:0)+Math.cos(offset)*.65+Math.cos(a-patrol)*.12;
  if(value>score){best=q;score=value;}
 }
 if(!best)return;
 const moved=distance(c,best);c.heading=Math.atan2(best.x-c.x,best.z-c.z);c.x=best.x;c.z=best.z;c.gait=(c.gait+moved*5)%(Math.PI*2);
}
