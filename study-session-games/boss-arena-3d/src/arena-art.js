// Rendering-only interpolation and detail budgets. No gameplay mutations.
import {playerCastPose} from './arena-combo.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createPoseBlend(){
 let state=null,cast=null;
 return {reset(){state=null;cast=null;},update(world,dt){
   const desired={moving:clamp(world.moving||0,0,1),bossMoving:clamp(world.bossMoving||0,0,1)};
   if(!state||world.reducedMotion)state=desired;
   else{const alpha=1-Math.exp(-12*clamp(dt||0,0,.1));for(const k of Object.keys(desired))state[k]+=(desired[k]-state[k])*alpha;}
   const next=playerCastPose(world.swing?.index,world.swing?.progress,{reducedMotion:world.reducedMotion});
   if(!cast||world.reducedMotion||dt<=0)cast=next;
   else {const a=1-Math.exp(-30*clamp(dt,0,.05));for(const k of Object.keys(next))cast[k]+=(next[k]-cast[k])*a;}
   return {...world,...state,castPose:{...cast}};
 }};
}
export function getVisualBudget(quality){
 return {Low:{detail:0,particles:0,scale:.6},Medium:{detail:1,particles:0,scale:.8},High:{detail:2,particles:19,scale:1},Ultra:{detail:2,particles:38,scale:1}}[quality]||{detail:2,particles:19,scale:1};
}
export function renderSize(width,height,dpr,quality){
 const scale=getVisualBudget(quality).scale;
 const w=Math.max(1,Math.round(width*Math.min(2,Math.max(1,dpr||1))*scale)),h=Math.max(1,Math.round(height*Math.min(2,Math.max(1,dpr||1))*scale));
 const cap=Math.min(1,Math.sqrt(2500000/(w*h)));
 return {w:Math.max(1,Math.floor(w*cap)),h:Math.max(1,Math.floor(h*cap))};
}
