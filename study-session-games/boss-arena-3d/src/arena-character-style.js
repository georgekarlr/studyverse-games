import {skeletonJoint} from './arena-skeleton.js';
import {bakedJoint} from './arena-baked-joints.js';
// C01/C03: presentation-only armor layers and phase silhouettes.
import {motionScalar,sampleMotionTrack} from './arena-motion-assets.js';
import {childJoint} from './arena-rig.js';
const scratch=new Float32Array(2),orbitScratch=new Float32Array(2);
export function heroMaterials(ascended){
 return ascended?{plate:'gold',trim:'ivory',soft:'deepGold',core:'ivory',helm:'gold'}:{plate:'blue',trim:'gold',soft:'cloth',core:'cyan',helm:'silver'};
}
export function renderHeroDetails(root,{part,detail,ascended,t,reducedMotion,cast,motion=null,actionClip=null}){
 const m=heroMaterials(ascended),nod=reducedMotion?0:(motion?.tracks.nod?motionScalar(motion.tracks.nod,t*1.8/(2*Math.PI),scratch):Math.sin(t*1.8)*.025);
 const head=skeletonJoint(root,motion,'head',{y:1.83,rx:nod-cast.lean*.25},actionClip);
 part.fixed(head,'helmet',m.helm,54,.02,.8);
 part.fixed(head,'facet','dark',55,0,.4);
 part.fixed(head,'heroEyes',m.core,50,.75,.3);
 part.fixed(head,'heroHeadTrim',m.trim,50,.03,.75);
 for(const side of [-1,1]){
  if(detail>0){part.fixed(head,'greave',m.plate,(side===-1?56:57),.02,.72);}
 }
 if(detail>0){part.fixed(head,'facet',m.core,110,.35,.5);part.fixed(head,'facet',m.core,111,.35,.5);}
 part.fixed(head,'facet',m.trim,58,.08,.8);
 if(detail>0){
  for(const side of [-1,1]){
   part.fixed(root,'greave',m.plate,(side===-1?59:60),.02,.65);
   if(detail>1){part.fixed(root,'greave',m.trim,(side===-1?61:62),.06,.70);}
  }
 }
 if(detail>0){part.fixed(root,'facet',m.trim,112,.04,.75);part.fixed(root,'facet',m.trim,113,.04,.75);}
 if(detail>1){part.fixed(root,'facet',m.core,114,.40,.55);part.fixed(root,'facet',m.core,115,.40,.55);}
 if(detail>1){part.fixed(head,'engravedSeal',m.trim,63,.04,.7);for(const side of [-1,1])part.fixed(root,'templeFiligree',m.trim,(side===-1?64:65),.03,.7);}
 if(ascended){
  for(const side of [-1,1]){
   const wing=bakedJoint(root,motion,'wing',side,reducedMotion?NaN:t*2.8/(2*Math.PI),{x:side*.39,y:1.46,z:-.26,ry:side*.26,rz:-side*(.28+(reducedMotion?0:(motion?.tracks.wing?motionScalar(motion.tracks.wing,t*2.8/(2*Math.PI),scratch):Math.sin(t*2.8)*.09)))});
   for(let i=0;i<(detail>0?3:2);i++)part(wing,'crystal',i===0?'ivory':'gold',side*(.26+i*.24),.20+i*.19,-.04,.10,.37-i*.05,.10,0,0,-side*.52,.57,.55);
  }
  part(head,'energyArc','gold',0,.34,0,.25,.25,.25,0,Math.PI/2,0,.5,.25);
 }
}
export function guardianMaterials(phase){
 return phase>=3?{plate:'deepGold',overlay:'gold',trim:'ivory',core:'gold'}:phase===2?{plate:'slate',overlay:'marble',trim:'silver',core:'violet'}:{plate:'stone',overlay:'marble',trim:'gold',core:'purple'};
}
export function renderGuardianPhase(root,{phase,part,t,detail,reducedMotion,phaseTransition=0,motion=null}){
 if(phase<2)return;
 const m=guardianMaterials(phase),count=detail>0?4:2,angle=reducedMotion?0:t*.48,unfold=reducedMotion?1:1-Math.min(1,phaseTransition/1.2);
 for(let i=0;i<count;i++){
  const a=i*2*Math.PI/count+angle,r=(phase===3?1.44:1.23)*(.62+.38*unfold);
  const orbit=motion?.tracks.orbit?sampleMotionTrack(motion.tracks.orbit,a/(2*Math.PI),orbitScratch,true):null;
  part(root,'crystal',m.core,(orbit?orbit[0]:Math.cos(a))*r,3.50+(reducedMotion?0:(motion?.tracks.orbitLift?motionScalar(motion.tracks.orbitLift,a/Math.PI,scratch):Math.sin(a*2)*.16)),(orbit?orbit[1]:Math.sin(a))*r,.13,.34,.13,a,0,0,.49,.55);
 }
 if(detail>0)for(const side of [-1,1]){part(root,'guardianPlate',m.overlay,side*.90,2.75,-.31,.29,.51,.19,0,0,side*(.23+.12*unfold),.06,.68);}
 if(detail>0){part.fixed(root,'facet',m.core,118,.48,.55);part.fixed(root,'facet',m.core,119,.48,.55);}
 if(phase>=3){
  part(root,'energyArc','gold',0,4.19,-.09,.79,.79,.79,0,Math.PI/2,angle,.55,.35);
  if(detail>0)for(const side of [-1,1])part.fixed(root,'guardianPlate','gold',(side===-1?66:67),.13,.65);
 }
}
