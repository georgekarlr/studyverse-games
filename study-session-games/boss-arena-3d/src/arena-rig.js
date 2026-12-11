// Local procedural articulated rigs. Rigid pieces, not imported skinned meshes.
// Keyframes describe only presentation; game simulation remains authoritative.
import {multiply,transform} from './math3d.js';
import {createPoseClip} from './arena-pose-clip.js';
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const walk=[
 {at:0,hip:-.32,knee:.08,elbow:.14},
 {at:.25,hip:0,knee:.48,elbow:.23},
 {at:.5,hip:.32,knee:.08,elbow:.14},
 {at:.75,hip:0,knee:.16,elbow:.07},
 {at:1,hip:-.32,knee:.08,elbow:.14}
];
const walkClip=createPoseClip(['hip','knee','elbow'],walk.map(({at,...value})=>({at,value})),{loop:true});
export function sampleWalk(phase,out={}){return walkClip.sample(phase,out);}
export function locomotionPose(t,moving,side,{guardian=false,reducedMotion=false,gaitPhase=null}={}){
 t=Number.isFinite(t)?t:0;const amount=clamp(moving),phase=(Number.isFinite(gaitPhase)?gaitPhase:t*(guardian?.85:1.4))+(side===1?.5:0);
 const frame=sampleWalk(phase),breath=reducedMotion?0:Math.sin(t*2)*.025;
 return {hip:frame.hip*amount*(guardian?.72:1.15),knee:frame.knee*amount*(guardian?.65:1.08),elbow:frame.elbow*amount+breath,arm:-frame.hip*amount*.85,ankle:-frame.knee*amount*.26,twist:reducedMotion?0:Math.sin(phase*2*Math.PI)*.045*amount,bob:reducedMotion?0:(1-Math.cos(phase*4*Math.PI))*(guardian?.021:.024)*amount,breath};
}
export function childJoint(parent,{x=0,y=0,z=0,ry=0,rx=0,rz=0}={}){
 return multiply(parent,transform(x,y,z,1,1,1,ry,rx,rz));
}
