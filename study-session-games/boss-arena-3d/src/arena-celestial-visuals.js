// Original offline decoration and magical presentation. Never changes simulation state.
import {surface,transform} from './math3d.js';
import {childJoint} from './arena-rig.js';

// A small curved aerial energy ribbon in the local XY plane.
export function createCelestialVisualMeshes(){
 const arc=surface(4,24,(v,u)=>{
  const a=(u-.5)*Math.PI*1.35,b=v*2*Math.PI,ca=Math.cos(a),sa=Math.sin(a);
  const tube=.025+.035*Math.sin(Math.PI*u),r=1+tube*Math.cos(b);
  return [ca*r,sa*r,tube*Math.sin(b),ca*Math.cos(b),sa*Math.cos(b),Math.sin(b)];
 });
 return {energyArc:arc};
}
const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const styles=[
 {axis:[.18,.35,-.42],radius:.43,spin:1,accent:'ice'},
 {axis:[-.28,-.48,.65],radius:.46,spin:-1,accent:'violet'},
 {axis:[.65,.1,-.75],radius:.49,spin:1,accent:'ice'},
 {axis:[.2,.8,.25],radius:.58,spin:1,accent:'violet'},
 {axis:[.3,.35,0],radius:.61,spin:-1,accent:'ivory'}
];
export function renderCastFocus(parent,swing,cast,color,{part,detail=0,reducedMotion=false}){
 if(!swing||!styles[swing.index])return;
 const p=clamp(swing.progress),energy=clamp(cast.energy),style=styles[swing.index];
 if(energy<.025)return;
 const focus=childJoint(parent,{y:-.40,z:.10});
 const size=.13+.10*energy,accent=color==='gold'?'ivory':style.accent;
 part(focus,'crystal',color,0,0,0,size,size*1.55,size,0,0,0,.45+energy*.8,.5);
 part(focus,'facet',accent,0,0,.025,size*.6,size*.7,size*.65,0,0,0,.65+energy*.6,.3);
 if(reducedMotion)return;
 const radius=style.radius*(.78+.22*energy),angle=style.spin*(p-.5)*2.7;
 part(focus,'energyArc',color,0,0,0,radius,radius,radius,style.axis[0],style.axis[1],style.axis[2]+angle,.35+energy*.6,.15);
 if(detail>0)part(focus,'energyArc',accent,0,.025,0,radius*.82,radius*.82,radius*.82,-style.axis[0],style.axis[1]+.4,style.axis[2]-angle*.6,.35+energy*.55,.15);
 if(detail>1)for(let i=0;i<3;i++){
  const a=i*2.094+angle;
  part(focus,'facet',accent,Math.cos(a)*radius*.78,Math.sin(a)*radius*.78,.06*Math.sin(a*2),.035,.07,.035,0,0,a,.45+energy*.45,.3);
 }
}
export function renderHeroMantle(root,{part,detail,cast,sway,ascended,reducedMotion}){
 const color=ascended?'deepGold':'indigo',trim=ascended?'ivory':'silver';
 const drape=childJoint(root,{y:1.43,z:-.22,rx:-.14-(reducedMotion?0:sway*.20+cast.lean*.33),rz:reducedMotion?0:cast.roll*.36});
 part(drape,'chest',color,0,-.24,-.04,.33,.32,.065,0,0,0,0,.12);
 const hem=childJoint(drape,{y:-.48,z:-.02,rx:-.13-(reducedMotion?0:sway*.12+cast.energy*.18)});
 part(hem,'guardianPlate',color,0,-.16,0,.29,.23,.058,0,0,0,0,.1);
 if(detail>0){
  for(const side of [-1,1])part(drape,'facet',trim,side*.26,-.19,-.07,.036,.28,.025,0,0,side*.10,.03,.65);
  part(hem,'crystal',ascended?'gold':'ice',0,-.10,-.07,.048,.13,.035,0,0,0,.32,.4);
  const tail=childJoint(hem,{y:-.29,rx:reducedMotion?-.08:-.15-sway*.12,rz:reducedMotion?0:cast.roll*.16});part(tail,'guardianPlate',color,0,-.12,-.015,.24,.18,.045,0,0,0,0,.12);
  if(detail>1)for(const side of [-1,1])part(tail,'facet',trim,side*.17,-.13,-.054,.024,.13,.018,0,0,side*.12,.05,.6);
 }
}
export function decorateTemplePillar(prop,{x,z,h,a,index}){
 const tint=index%4===0?'violet':'ice';
 prop('plinth','marble',x,h*.16,z,.63,.12,.63,a,0,0,0,.35,0,1);
 prop('plinth','marble',x,h*.88,z,.64,.12,.64,a,0,0,0,.35,0,1);
 if(index%2===0){
  prop('facet',tint,x,h+.14,z,.35,.22,.35,a,0,0,.24,.55,0,2);
  const out=1.045;prop('crystal',tint,x*out,1.1,z*out,.17,.43,.17,a,0,0,.22,.45,0,2);
 }
}
