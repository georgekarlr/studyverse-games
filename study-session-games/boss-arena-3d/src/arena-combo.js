import {createPoseClip} from './arena-pose-clip.js';
// Original procedural fantasy casting animation, independent of study rules.
const keys=['yaw','lean','roll','lift','armYaw','armPitch','armRoll','elbow','offArm','hip','knee','energy'];
const zero=Object.freeze(Object.fromEntries(keys.map(k=>[k,0])));
const stages=[
 {name:'Spark',duration:.42,mark:.19,color:'cyan',prepare:[-.24,-.08,.04,0,-.65,-.35,-.25,.35,-.20,-.08,.12,.4],peak:[.24,.10,-.08,.03,.75,-1.3,-.38,.18,.35,.22,.22,1]},
 {name:'Echo',duration:.44,mark:.20,color:'purple',prepare:[.28,-.08,-.04,0,.70,-.45,-.34,.35,.22,.13,.18,.4],peak:[-.30,.12,.09,.03,-.75,-1.4,-.32,.15,-.42,-.20,.28,1]},
 {name:'Rise',duration:.48,mark:.23,color:'cyan',prepare:[-.10,.18,.06,-.06,-.22,-.15,-.25,.55,.30,-.18,.40,.45],peak:[.12,-.13,-.04,.13,.25,-2.25,-.25,.20,-.45,.25,.16,1]},
 {name:'Orbit',duration:.47,mark:.22,color:'purple',prepare:[-.40,-.08,.09,0,-.80,-.72,-.40,.25,.35,-.12,.18,.4],peak:[.48,.08,-.12,.08,.85,-1.10,-.60,.12,-.60,.34,.24,1]},
 {name:'Radiance',duration:.62,mark:.31,color:'gold',prepare:[0,-.14,0,-.05,0,-1.75,-.18,.50,-.70,-.16,.36,.55],peak:[0,.17,0,.12,0,-2.55,-.24,.08,-1.0,.35,.26,1]}
];
const pose=values=>Object.fromEntries(keys.map((k,i)=>[k,values[i]]));
export const PLAYER_COMBO=Object.freeze(stages.map(({name,duration,mark,color})=>Object.freeze({name,duration,mark,color})));
// Construct the original five keyframes once, rather than allocating
// prepare/crest/settle objects and a frame array on every pose evaluation.
const clips=Object.freeze(stages.map(stage=>{
 const peak=stage.mark/stage.duration,prepared=pose(stage.prepare),crest=pose(stage.peak);
 const settle=Object.fromEntries(keys.map(k=>[k,crest[k]*(k==='energy'?.34:k==='lift'?.20:.30)]));
 return createPoseClip(keys,[{at:0,value:zero},{at:peak*.40,value:prepared},{at:peak,value:crest},{at:peak+(1-peak)*.42,value:settle},{at:1,value:zero}]);
}));
export function playerCastPose(index,progress,{reducedMotion=false}={},out={}){
 const clip=clips[index];
 const result=clip?clip.sample(progress,out):Object.assign(out,zero);
 if(reducedMotion){result.lift=0;result.roll*=.5;}
 return result;
}
