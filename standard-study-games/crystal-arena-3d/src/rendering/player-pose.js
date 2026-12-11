import {castPose} from '../gameplay/attack-combo.js';
// Authored rigid-joint curves, blended on simulation time. No gameplay writes.
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
const wave=(a)=>Math.sin(a);
export function createPlayerPose(){
 let last=null,run=0,dash=0,blink=0,hold=0,hit=0;
 function frame(view,reduced){
  const p=view.player,t=view.elapsed,dt=last===null?0:Math.max(0,Math.min(.1,t-last));last=t;
  const blend=(a,b,s)=>mix(a,b,1-Math.exp(-s*dt));
  run=blend(run,clamp(p.speed/5.2),15);dash=blend(dash,p.skill==='dash'?1:0,22);blink=blend(blink,p.skill==='blink'?1:0,20);hold=blend(hold,view.crystals.some(c=>c.owner==='player')?1:0,17);
  hit=blend(hit,view.recovery>.82?1:0,20);
  const gait=p.gait,breath=reduced?0:Math.sin(t*2.3)*.012;
  const stride=reduced?0:wave(gait)*run,body=reduced?0:Math.abs(wave(gait+Math.PI/2))*run*.045+breath;
  const arms=[],legs=[],cast=castPose(view.pulse,reduced);
  for(const side of [-1,1]){
   const phase=gait+(side===1?Math.PI:0),s=wave(phase)*run,step=smooth(clamp(Math.cos(phase)));
   const shoulder=mix(-s*.52,-.48,hold),elbow=mix(.24+Math.max(0,-s)*.36,1.04,hold);
   const thigh=s*.56,knee=Math.max(0,-s)*.75;
   const useCast=cast&&side===(hold>.5?1:cast.side);arms.push({side,shoulder:useCast?cast.pitch:reduced?-.18*hold:mix(shoulder,-.72,dash),elbow:useCast?cast.elbow:reduced?.4*hold:elbow});
   legs.push({side,thigh:reduced?0:mix(thigh,side*.25,dash),knee:reduced?0:knee,lift:reduced?0:step*run*.11});
  }
  return {stride,body,lean:reduced?0: .09*run+.26*dash-.13*hit+(cast?.lean||0),arms,legs,blink:reduced?0:blink,hold,hit,dash};
 }
 return {frame};
}
