import {skeletonJoint,skeletonTransform,jointName} from './arena-skeleton.js';
import {bakedJoint,gaitPhaseFor} from './arena-baked-joints.js';
// Procedural articulated models using the existing offline mesh library.
import {motionScalar} from './arena-motion-assets.js';
import {transform} from './math3d.js';
import {childJoint,locomotionPose} from './arena-rig.js';
const scratch=new Float32Array(1);
export function renderFamiliar(f,t,{part,reducedMotion=false,cameraYaw=0,detail=0,motion=null}){
 const scale=f.state==='disperse'?(motion?.tracks.disperse?motionScalar(motion.tracks.disperse,f.clock/.42,scratch,false):Math.max(.01,f.clock/.42)):f.state==='appear'?(motion?.tracks.appear?motionScalar(motion.tracks.appear,f.clock/.35,scratch,false):Math.max(.05,1-f.clock/.35)):1;
 const warn=f.state==='charge'?1:0,glow=.45+warn*.65,solar=f.kind==='Solar Wisp',floating=f.kind==='Astral Wisp'||solar,stone=f.kind==='Stone Familiar';
 const actionClip=floating?(reducedMotion?{key:'rest_reduced',progress:0}:null):f.state==='roam'?null:{key:warn?'charge':'rest',progress:0};
 const gait=locomotionPose(t,f.state==='roam'?1:0,-1,{gaitPhase:f.gait,reducedMotion,motion});
 const root=skeletonTransform(motion,f.x,floating?1.05+(reducedMotion?0:(motion?.tracks.hover?motionScalar(motion.tracks.hover,f.age*4/(2*Math.PI),scratch):Math.sin(f.age*4)*.14)):gait.bob,f.z,scale,scale,scale,f.heading||0);
 if(floating){
  part.fixed(root,'crystal',solar?'gold':'cyan',84,glow);
  if(detail>1)part.fixed(root,'crystalMount','silver',85,.08,.65);
  if(solar)part(root,'energyArc','ivory',0,.86,0,.35,.35,.35,0,Math.PI/2,reducedMotion?0:t*.45,.65,.3);
  part.fixed(root,'guardianCrown','silver',86);part.fixed(root,'ball','dark',87);
  for(const side of [-1,1]){
   const wing=bakedJoint(root,motion,'wing',side,reducedMotion?NaN:f.age*5/(2*Math.PI),{x:side*.23,y:.47,rz:side*(.36+(reducedMotion?0:(motion?.tracks.wing?motionScalar(motion.tracks.wing,f.age*5/(2*Math.PI),scratch):Math.sin(f.age*5)*.28)))},actionClip);
   part.fixed(wing,'crystal',solar?'gold':'purple',(side===-1?88:89),.75);
   part.fixed(wing,'facet','cyan',(side===-1?90:91),glow);
   if(detail>0)part.fixed(wing,'crystal','ice',(side===-1?92:93),.42,.35);

  }
  part.fixed(root,'wispEyes','cyan',94,1.1);
  part.fixed(root,'crystal','purple',95,.65);
 }else{
  const body=skeletonJoint(root,motion,'body',{y:.06,rx:warn?-.15:0},actionClip);
  part(body,stone?'guardianPlate':'chest',stone?'stone':'purple',0,.76,0,stone?.43:.31,.35,.29,0,0,0,.12);
  if(detail>0)part(body,'facet',stone?'gold':'silver',0,.80,.23,stone?.28:.21,.22,.10,0,0,0,.05,.65);
  part.fixed(body,'crystal',stone?'gold':'cyan',96,glow);
  part.fixed(body,'helmet',stone?'slate':'silver',97);part.fixed(body,'ball','dark',98);
  part.fixed(body,'familiarEyes',stone?'gold':'cyan',99,1.1);
  for(const side of [-1,1]){
   const walk=locomotionPose(t,f.state==='roam'?1:0,side,{gaitPhase:f.gait,reducedMotion,motion});

   const phase=f.state==='roam'?gaitPhaseFor(t,{gaitPhase:f.gait},side):NaN;
   const arm=bakedJoint(body,motion,'arm',side,phase,{x:side*(stone?.45:.36),y:.91,rx:warn?-.8:walk.arm,rz:side*.2},actionClip);
   part(arm,'shoulder',stone?'stone':'purple',0,0,0,stone?.24:.18,.20,.20);
   if(detail>0)part.fixed(arm,'facet',stone?'marble':'ice',(side===-1?100:101),.14,.4);
   const elbow=skeletonJoint(arm,motion,jointName('elbow',side),{y:-.20,rx:walk.elbow});
   part(elbow,stone?'facet':'crystal',stone?'slate':'cyan',0,-.12,0,.15,.23,.14,0,0,0,stone?.05:glow);
   const leg=bakedJoint(body,motion,'hip',side,phase,{x:side*.14,y:.46,rx:walk.hip},actionClip);
   part.fixed(leg,'greave',stone?'stone':'purple',102);
   const foot=bakedJoint(leg,motion,'foot',side,phase,{y:-.22,rx:walk.knee},actionClip);part.fixed(foot,'facet',stone?'slate':'silver',103);
  }
  if(detail>1)part.fixed(body,'engravedSeal',stone?'gold':'silver',104,.04,.65);
  if(stone)part.fixed(body,'guardianPlate','gold',105,.18);
  else for(const side of [-1,1])part.fixed(body,'crystal','purple',(side===-1?106:107),.55);
 }
 if(f.state!=='disperse'&&f.state!=='appear'){
  const badge=transform(f.x,floating?2.16:1.76,f.z,1,1,1,cameraYaw),indicator=part.effect||part;
  const ratio=Math.max(0,Math.min(1,f.health/f.maximum));
  indicator.fixed(badge,'plinth','dark',108);
  if(ratio>0)indicator(badge,'plinth',stone||solar?'gold':'cyan',-.35*(1-ratio),.005,0,.35*ratio,.027,.055,0,0,0,.7);
  if(warn)indicator.fixed(badge,'crystal','gold',109,1.1);
 }
}
