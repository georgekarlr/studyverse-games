// Local procedural articulated rigs. Rigid pieces, not imported skinned meshes.
// Keyframes describe only presentation; game simulation remains authoritative.
import {multiply,transform} from './math3d.js';
import {createPackedPoseClip} from './arena-pose-clip.js';
import {sampleMotionTrack,motionScalar} from './arena-motion-assets.js';
import {ANIMATION_DATA} from './arena-animation-data.js';
const clamp=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const walk=ANIMATION_DATA.walk,walkClip=createPackedPoseClip(walk.keys,walk.times,walk.values,{loop:true});
const table=ANIMATION_DATA.gait,values=table.values,stride=table.stride;
const walkScratch=new Float32Array(stride),breathScratch=new Float32Array(1);
export function sampleGait(phase,out=walkScratch){const p=((phase%1)+1)%1*table.count,i=Math.min(table.count-1,Math.floor(p)),a=p-i,j=i*stride;for(let k=0;k<stride;k++)out[k]=values[j+k]+(values[j+stride+k]-values[j+k])*a;return out;}
export function sampleWalk(phase,out={}){return walkClip.sample(phase,out);}
export function locomotionPose(t,moving,side,{guardian=false,reducedMotion=false,gaitPhase=null,motion=null}={}){
 t=Number.isFinite(t)?t:0;const amount=clamp(moving),phase=(Number.isFinite(gaitPhase)?gaitPhase:t*(guardian?.85:1.4))+(side===1?.5:0);
 const frame=motion?.tracks.gait?sampleMotionTrack(motion.tracks.gait,phase,walkScratch,true):sampleGait(phase),breath=reducedMotion?0:(motion?.tracks.breath?motionScalar(motion.tracks.breath,t/Math.PI,breathScratch):Math.sin(t*2)*.025);
 return {hip:frame[0]*amount*(guardian?.72:1.15),knee:frame[1]*amount*(guardian?.65:1.08),elbow:frame[2]*amount+breath,arm:frame[3]*amount,ankle:frame[4]*amount,twist:reducedMotion?0:frame[5]*amount,bob:reducedMotion?0:frame[6]*(guardian?.021:.024)*amount,breath};
}
export function childJoint(parent,{x=0,y=0,z=0,ry=0,rx=0,rz=0}={}){
 return multiply(parent,transform(x,y,z,1,1,1,ry,rx,rz));
}
