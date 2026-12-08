import {sampleWalk,locomotionPose,childJoint} from '../src/arena-rig.js';
import {transform,multiply} from '../src/math3d.js';
export function runRigChecks(){
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 for(const t of [-1,-.1,0,.25,.5,.75,1,8.33,NaN])check(Object.values(sampleWalk(t)).every(Number.isFinite),'Finite keyframe '+t);
 check(JSON.stringify(sampleWalk(0))===JSON.stringify(sampleWalk(1)),'Loop continuity');
 check(Math.abs(sampleWalk(.999999).hip-sampleWalk(0).hip)<.0001,'Smooth loop seam');
 const idle=locomotionPose(1,0,-1);check(idle.hip===0&&idle.knee===0&&idle.arm===0,'Idle locomotion');
 const a=locomotionPose(0,1,-1),b=locomotionPose(0,1,1);check(a.hip<0&&b.hip>0,'Opposing leg poses');
 check(locomotionPose(.18,1,-1).knee>0,'Knee articulation');
 const reduced=locomotionPose(1,1,-1,{reducedMotion:true});check(reduced.bob===0&&reduced.breath===0,'Reduced motion decorative bypass');
 const parent=transform(1,2,3,1,1,1,.5,.3,0),joint=childJoint(parent,{y:-.39,rx:.4}),reference=multiply(parent,transform(0,-.39,0,1,1,1,0,.4,0));
 check(joint.every((v,i)=>Math.abs(v-reference[i])<.00001),'Joint inherits parent transform');
 const end=childJoint(joint,{y:-.34});check(end.every(Number.isFinite)&&Math.abs(end[13]-joint[13])>.1,'Nested joint moves');
 check(JSON.stringify(locomotionPose(2,1,1))===JSON.stringify(locomotionPose(2,1,1)),'Deterministic frozen time');
 return {checks};
}
