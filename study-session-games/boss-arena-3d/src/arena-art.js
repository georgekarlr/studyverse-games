// Rendering-only interpolation and detail budgets. No gameplay mutations.
import {playerCastPose} from './arena-combo.js';
import {sampleMotionTrack} from './arena-motion-assets.js';
import {ANIMATION_DATA} from './arena-animation-data.js';
import {guardianMobilityPose} from './arena-mobility-visuals.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Continuous presentation targets for the articulated guardian rig.
export function guardianPoseTarget(world){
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
// Position, heading and gait already share an interpolated presentation sample.
// Avoid lagging that sample with a second exponential filter.
export function createPoseBlend(motion={}){
 const cast={},out={},guardian={},castScratch=new Float32Array(12),guardianScratch=new Float32Array(6);
 const heroMotion=motion.hero,guardianMotion=motion.guardian,castKeys=ANIMATION_DATA.comboKeys;
 function sampleCast(index,progress,reduced){const track=heroMotion?.tracks['cast'+index];if(!track){playerCastPose(index,progress,{reducedMotion:reduced},cast);return;}sampleMotionTrack(track,progress,castScratch);for(let k=0;k<castKeys.length;k++)cast[castKeys[k]]=castScratch[k];if(reduced){cast.lift=0;cast.roll*=.5;}}
 function sampleGuardian(world){const action=world.guardianAction||{kind:'idle',progress:0};const key=action.kind+(world.reducedMotion&&(action.kind==='dash_travel'||action.kind==='blink_travel')?'_reduced':'');const track=guardianMotion?.tracks[key];if(!track)return guardianPoseTarget(world);sampleMotionTrack(track,action.progress,guardianScratch);guardian.arm=guardianScratch[0];guardian.lean=guardianScratch[1];guardian.knee=guardianScratch[2];guardian.lift=guardianScratch[3];guardian.stride=guardianScratch[4];guardian.elbow=guardianScratch[5];return guardian;}let lastIndex,lastProgress,lastReduced,valid=false;
 return {reset(){valid=false;},update(world){
  const index=world.swing?.index,progress=world.swing?.progress,reduced=world.reducedMotion;if(!valid||index!==lastIndex||progress!==lastProgress||reduced!==lastReduced){sampleCast(index,progress,reduced);lastIndex=index;lastProgress=progress;lastReduced=reduced;valid=true;}const next=cast;
  return Object.assign(out,world,{moving:clamp(world.moving||0,0,1),bossMoving:clamp(world.bossMoving||0,0,1),castPose:next,guardianPose:sampleGuardian(world),heroMotion,guardianMotion,effectMotion:motion.effects});
 }};
}
const VISUAL_BUDGETS=Object.freeze(Object.fromEntries(Object.entries({Medium:{detail:1,particles:8,scale:.75,pixels:1200000,materialStrength:0,lighting:1},High:{detail:2,particles:19,scale:1,pixels:2000000,materialStrength:.19,lighting:2},Ultra:{detail:2,particles:38,scale:1,pixels:2500000,materialStrength:.25,lighting:2}}).map(([name,value])=>[name,Object.freeze(value)])));
export function getVisualBudget(quality){return Object.hasOwn(VISUAL_BUDGETS,quality)?VISUAL_BUDGETS[quality]:VISUAL_BUDGETS.High;}
export function renderSize(width,height,dpr,quality,resolutionScale=1,limits=null){
 const budget=getVisualBudget(quality),scale=budget.scale*clamp(Number.isFinite(resolutionScale)?resolutionScale:1,.65,1);
 const w=Math.max(1,Math.round(width*Math.min(1.6,Math.max(1,dpr||1))*scale)),h=Math.max(1,Math.round(height*Math.min(1.6,Math.max(1,dpr||1))*scale));
 const cap=Math.min(1,Math.sqrt(budget.pixels/(w*h)),(limits?.width||Infinity)/w,(limits?.height||Infinity)/h);
 return {w:Math.max(1,Math.floor(w*cap)),h:Math.max(1,Math.floor(h*cap))};
}

// Fast pressure relief; slower recovery. Fresh render samples only, no paused time.
export function createAdaptiveQuality(){
 const levels=['Medium','High'];let index=1,scale=.9,seconds=0,frames=0,cost=0,costCount=0,gpu=0,gpuCount=0,stable=0,pressure=0,sinceChange=Infinity;
 function clear(){seconds=frames=cost=costCount=gpu=gpuCount=0;}
 return {observe(dt,active,submissionSeconds=null,gpuMs=null,targetSeconds=1/60){
  if(!active||!Number.isFinite(dt)||dt<=0){clear();stable=pressure=0;return levels[index];}
  seconds+=Math.min(dt,.25);sinceChange+=Math.min(dt,.25);frames++;
  if(Number.isFinite(submissionSeconds)&&submissionSeconds>=0){cost+=submissionSeconds;costCount++;}
  if(Number.isFinite(gpuMs)&&gpuMs>=0){gpu+=gpuMs;gpuCount++;}
  if(seconds>=.65){
   const mean=seconds/frames,cpu=costCount?cost/costCount:0,g=gpuCount?gpu/gpuCount:0;
   const slow=mean>Math.max(.022,targetSeconds*1.25)||cpu>.014||g>17.5,fast=mean<Math.max(.0188,targetSeconds*1.12)&&cpu<.009&&g<11&&costCount>0;
   if(slow){stable=0;pressure++;if(pressure>=2&&sinceChange>=1.5){let changed=false;if(scale>.66){scale=Math.max(.65,scale-.10);changed=true;}else if(index>0){index--;scale=.9;changed=true;}if(changed){sinceChange=0;pressure=0;}}}
   else if(fast){pressure=0;stable+=seconds;if(stable>=5&&sinceChange>=5){let changed=false;if(scale<.99){scale=Math.min(1,scale+.05);changed=true;}else if(index<levels.length-1){index++;scale=.9;changed=true;}if(changed)sinceChange=0;stable=0;}}
   else stable=pressure=0;clear();
  }
  return levels[index];
 },view:()=>levels[index],resolutionScale:()=>scale,reset(){index=1;scale=.9;stable=pressure=0;sinceChange=Infinity;clear();}};
}
