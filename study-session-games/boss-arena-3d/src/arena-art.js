// Rendering-only interpolation and detail budgets. No gameplay mutations.
import {playerCastPose} from './arena-combo.js';
import {guardianMobilityPose} from './arena-mobility-visuals.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Continuous presentation targets for the articulated guardian rig.
function guardianPoseTarget(world){
 const action=world.guardianAction||{kind:'idle',progress:0};
 const p=clamp(Number.isFinite(action.progress)?action.progress:0,0,1),s=p*p*(3-2*p),rest=1-s;
 const pose=guardianMobilityPose(world);
 let arm=0,lean=0,stride=1,elbow=1;
 switch(action.kind){
  case 'smash_warning':arm=-2.2*s;lean=-.10*s;stride=1-s;elbow=1-s;break;
  case 'smash_effect':arm=-2.2*rest;lean=.20*rest;stride=s;elbow=s;break;
  case 'orb_warning':arm=-1.2*s;lean=-.12*s;stride=1-s;elbow=1-s;break;
  case 'orb_release':arm=-1.2*rest;lean=.14*rest;stride=s;elbow=s;break;
  case 'dash_warning':case 'blink_warning':arm=-.65*s;lean=-.12*s;stride=1-s;elbow=1-s;break;
  case 'dash_travel':case 'blink_travel':stride=0;elbow=0;break;
 }
 return {arm:arm+pose.arm,lean:lean+pose.lean,knee:pose.knee,lift:pose.lift*2,stride,elbow};
}
export function createPoseBlend(){
 let state=null,cast=null,heads=null,guardianPose=null;
 const nextCast={};
 return {reset(){state=null;cast=null;heads=null;guardianPose=null;},update(world,dt){
   const desired={moving:clamp(world.moving||0,0,1),bossMoving:clamp(world.bossMoving||0,0,1)};
   if(!state||world.reducedMotion)state=desired;
   else{const alpha=1-Math.exp(-12*clamp(dt||0,0,.1));for(const k of Object.keys(desired))state[k]+=(desired[k]-state[k])*alpha;}
   const next=playerCastPose(world.swing?.index,world.swing?.progress,{reducedMotion:world.reducedMotion},nextCast);
   if(!cast||world.reducedMotion||!world.swing&&dt<=0){if(!cast)cast={};Object.assign(cast,next);}
   else {const a=1-Math.exp(-30*clamp(dt,0,.05));for(const k of Object.keys(next))cast[k]+=(next[k]-cast[k])*a;}
   const nextHeads={player:world.player.heading,boss:world.boss.heading};
   if(!heads||world.reducedMotion)heads=nextHeads;else if(dt>0){const a=1-Math.exp(-18*clamp(dt,0,.05));for(const k of Object.keys(nextHeads)){const delta=Math.atan2(Math.sin(nextHeads[k]-heads[k]),Math.cos(nextHeads[k]-heads[k]));heads[k]+=delta*a;}}
   const nextGuardian=guardianPoseTarget(world);
   if(!guardianPose||world.reducedMotion)guardianPose=nextGuardian;
   else if(dt>0){const a=1-Math.exp(-18*clamp(dt,0,.1));for(const k of Object.keys(nextGuardian))guardianPose[k]+=(nextGuardian[k]-guardianPose[k])*a;}
   return {...world,...state,player:{...world.player,heading:heads.player},boss:{...world.boss,heading:heads.boss},castPose:{...cast},guardianPose:{...guardianPose}};
 }};
}
const VISUAL_BUDGETS=Object.freeze(Object.fromEntries(Object.entries({Low:{detail:0,particles:0,scale:.55,pixels:700000,materialStrength:0,lighting:0},Medium:{detail:1,particles:8,scale:.75,pixels:1200000,materialStrength:0,lighting:1},High:{detail:2,particles:19,scale:1,pixels:2000000,materialStrength:.19,lighting:2},Ultra:{detail:2,particles:38,scale:1,pixels:2500000,materialStrength:.25,lighting:2}}).map(([name,value])=>[name,Object.freeze(value)])));
export function getVisualBudget(quality){return Object.hasOwn(VISUAL_BUDGETS,quality)?VISUAL_BUDGETS[quality]:VISUAL_BUDGETS.High;}
export function renderSize(width,height,dpr,quality,resolutionScale=1,limits=null){
 const budget=getVisualBudget(quality),scale=budget.scale*clamp(Number.isFinite(resolutionScale)?resolutionScale:1,.65,1);
 const w=Math.max(1,Math.round(width*Math.min(1.6,Math.max(1,dpr||1))*scale)),h=Math.max(1,Math.round(height*Math.min(1.6,Math.max(1,dpr||1))*scale));
 const cap=Math.min(1,Math.sqrt(budget.pixels/(w*h)),(limits?.width||Infinity)/w,(limits?.height||Infinity)/h);
 return {w:Math.max(1,Math.floor(w*cap)),h:Math.max(1,Math.floor(h*cap))};
}

// Fast pressure relief; slower recovery. Fresh render samples only, no paused time.
export function createAdaptiveQuality(){
 const levels=['Low','Medium','High'];let index=1,scale=.9,seconds=0,frames=0,cost=0,costCount=0,gpu=0,gpuCount=0,stable=0;
 function clear(){seconds=frames=cost=costCount=gpu=gpuCount=0;}
 return {observe(dt,active,submissionSeconds=null,gpuMs=null,targetSeconds=1/60){
  if(!active||!Number.isFinite(dt)||dt<=0){clear();stable=0;return levels[index];}
  seconds+=Math.min(dt,.25);frames++;
  if(Number.isFinite(submissionSeconds)&&submissionSeconds>=0){cost+=submissionSeconds;costCount++;}
  if(Number.isFinite(gpuMs)&&gpuMs>=0){gpu+=gpuMs;gpuCount++;}
  if(seconds>=.65){
   const mean=seconds/frames,cpu=costCount?cost/costCount:0,g=gpuCount?gpu/gpuCount:0;
   const slow=mean>Math.max(.022,targetSeconds*1.25)||cpu>.014||g>17.5,fast=mean<Math.max(.0188,targetSeconds*1.12)&&cpu<.009&&g<11&&costCount>0;
   if(slow){stable=0;if(scale>.66)scale=Math.max(.65,scale-.10);else if(index>0){index--;scale=.9;}}
   else if(fast){stable+=seconds;if(stable>=3.5){if(scale<.99)scale=Math.min(1,scale+.05);else if(index<2){index++;scale=.9;}stable=0;}}
   else stable=0;clear();
  }
  return levels[index];
 },view:()=>levels[index],resolutionScale:()=>scale,reset(){index=1;scale=.9;stable=0;clear();}};
}
