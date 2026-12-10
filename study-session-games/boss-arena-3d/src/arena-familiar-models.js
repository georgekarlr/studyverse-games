// Procedural articulated models using the existing offline mesh library.
import {transform} from './math3d.js';
import {childJoint,locomotionPose} from './arena-rig.js';
export function renderFamiliar(f,t,{part,reducedMotion=false,cameraYaw=0,detail=0}){
 const scale=f.state==='disperse'?Math.max(.01,f.clock/.42):f.state==='appear'?Math.max(.05,1-f.clock/.35):1;
 const warn=f.state==='charge'?1:0,glow=.45+warn*.65,solar=f.kind==='Solar Wisp',floating=f.kind==='Astral Wisp'||solar,stone=f.kind==='Stone Familiar';
 const gait=locomotionPose(t,f.state==='roam'?1:0,-1,{gaitPhase:f.gait,reducedMotion});
 const root=transform(f.x,floating?1.05+(reducedMotion?0:Math.sin(f.age*4)*.14):gait.bob,f.z,scale,scale,scale,f.heading||0);
 if(floating){
  part(root,'crystal',solar?'gold':'cyan',0,.36,0,.25,.43,.23,0,0,0,glow);
  if(detail>1)part(root,'crystalMount','silver',0,.40,.19,.22,.26,.18,0,0,0,.08,.65);
  if(solar)part(root,'energyArc','ivory',0,.86,0,.35,.35,.35,0,Math.PI/2,reducedMotion?0:t*.45,.65,.3);
  part(root,'guardianCrown','silver',0,.70,0,.30,.20,.25);part(root,'ball','dark',0,.71,.21,.22,.075,.07);
  for(const side of [-1,1]){
   const wing=childJoint(root,{x:side*.23,y:.47,rz:side*(.36+(reducedMotion?0:Math.sin(f.age*5)*.28))});
   part(wing,'crystal',solar?'gold':'purple',side*.25,.11,0,.17,.32,.08,0,0,side*.65,.75);
   part(wing,'facet','cyan',side*.43,-.04,0,.10,.15,.08,0,0,0,glow);
   if(detail>0)part(wing,'crystal','ice',side*.29,-.14,-.03,.12,.23,.06,0,0,side*.68,.42,.35);
   part(root,'facet','cyan',side*.10,.73,.27,.055,.04,.045,0,0,0,1.1);
  }
  part(root,'crystal','purple',0,-.11,0,.13,.28,.13,0,0,0,.65);
 }else{
  const body=childJoint(root,{y:.06,rx:warn?-.15:0});
  part(body,stone?'guardianPlate':'chest',stone?'stone':'purple',0,.76,0,stone?.43:.31,.35,.29,0,0,0,.12);
  if(detail>0)part(body,'facet',stone?'gold':'silver',0,.80,.23,stone?.28:.21,.22,.10,0,0,0,.05,.65);
  part(body,'crystal',stone?'gold':'cyan',0,.78,.30,.14,.19,.10,0,0,0,glow);
  part(body,'helmet',stone?'slate':'silver',0,1.18,0,.25,.23,.23);part(body,'ball','dark',0,1.16,.20,.21,.065,.05);
  for(const side of [-1,1]){
   const walk=locomotionPose(t,f.state==='roam'?1:0,side,{gaitPhase:f.gait,reducedMotion});
   part(body,'facet',stone?'gold':'cyan',side*.09,1.17,.25,.045,.043,.035,0,0,0,1.1);
   const arm=childJoint(body,{x:side*(stone?.45:.36),y:.91,rx:warn?-.8:walk.arm,rz:side*.2});
   part(arm,'shoulder',stone?'stone':'purple',0,0,0,stone?.24:.18,.20,.20);
   if(detail>0)part(arm,'facet',stone?'marble':'ice',side*.11,.13,0,.11,.12,.14,0,0,0,.14,.4);
   const elbow=childJoint(arm,{y:-.20,rx:walk.elbow});
   part(elbow,stone?'facet':'crystal',stone?'slate':'cyan',0,-.12,0,.15,.23,.14,0,0,0,stone?.05:glow);
   const leg=childJoint(body,{x:side*.14,y:.46,rx:walk.hip});
   part(leg,'greave',stone?'stone':'purple',0,-.11,0,.13,.20,.13);
   const foot=childJoint(leg,{y:-.22,rx:walk.knee});part(foot,'facet',stone?'slate':'silver',0,-.12,.06,.15,.13,.22);
  }
  if(detail>1)part(body,'engravedSeal',stone?'gold':'silver',0,.79,.35,.19,.21,.12,0,0,0,.04,.65);
  if(stone)part(body,'guardianPlate','gold',0,.85,-.27,.32,.33,.13,0,0,0,.18);
  else for(const side of [-1,1])part(body,'crystal','purple',side*.30,1.28,0,.11,.23,.11,0,0,-side*.3,.55);
 }
 if(f.state!=='disperse'&&f.state!=='appear'){
  const badge=transform(f.x,floating?2.16:1.76,f.z,1,1,1,cameraYaw);
  const ratio=Math.max(0,Math.min(1,f.health/f.maximum));
  part(badge,'plinth','dark',0,0,0,.35,.035,.05);
  if(ratio>0)part(badge,'plinth',stone||solar?'gold':'cyan',-.35*(1-ratio),.005,0,.35*ratio,.027,.055,0,0,0,.7);
  if(warn)part(badge,'crystal','gold',0,.22,0,.10,.16,.10,0,0,0,1.1);
 }
}
