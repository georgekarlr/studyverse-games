// C01/C03: presentation-only armor layers and phase silhouettes.
import {childJoint} from './arena-rig.js';
export function heroMaterials(ascended){
 return ascended?{plate:'gold',trim:'ivory',soft:'deepGold',core:'ivory',helm:'gold'}:{plate:'blue',trim:'gold',soft:'cloth',core:'cyan',helm:'silver'};
}
export function renderHeroDetails(root,{part,detail,ascended,t,reducedMotion,cast}){
 const m=heroMaterials(ascended),nod=reducedMotion?0:Math.sin(t*1.8)*.025;
 const head=childJoint(root,{y:1.83,rx:nod-cast.lean*.25});
 part(head,'helmet',m.helm,0,0,0,.238,.27,.225,0,0,0,.02,.8);
 part(head,'facet','dark',0,-.012,.19,.194,.085,.075,0,0,0,0,.4);
 for(const side of [-1,1]){
  part(head,'facet',m.core,side*.083,.017,.257,.058,.022,.021,0,0,-side*.06,.75,.3);
  part(head,'facet',m.trim,side*.176,.083,-.01,.052,.13,.14,0,0,-side*.25,.03,.75);
  if(detail>0){part(head,'greave',m.plate,side*.148,-.095,.13,.060,.115,.085,0,0,side*.13,.02,.72);part(head,'facet',m.core,side*.176,.09,.101,.025,.06,.025,0,0,0,.35,.5);}
 }
 part(head,'facet',m.trim,0,.205,0,.075,.165,.18,0,0,0,.08,.8);
 if(detail>0){
  for(const side of [-1,1]){
   part(root,'greave',m.plate,side*.23,1.08,.03,.115,.20,.19,0,0,-side*.17,.02,.65);
   part(root,'facet',m.trim,side*.20,1.27,.22,.067,.16,.04,0,0,side*.20,.04,.75);
   if(detail>1){part(root,'facet',m.core,side*.19,1.36,.259,.021,.077,.018,0,0,side*.36,.40,.55);part(root,'greave',m.trim,side*.20,1.02,.12,.078,.08,.10,0,0,-side*.16,.06,.70);}
  }
 }
 if(detail>1){part(head,'engravedSeal',m.trim,0,.10,.222,.085,.085,.10,0,0,0,.04,.7);for(const side of [-1,1])part(root,'templeFiligree',m.trim,side*.20,1.28,.277,.07,.11,.08,0,0,side*.20,.03,.7);}
 if(ascended){
  for(const side of [-1,1]){
   const wing=childJoint(root,{x:side*.39,y:1.46,z:-.26,ry:side*.26,rz:-side*(.28+(reducedMotion?0:Math.sin(t*2.8)*.09))});
   for(let i=0;i<(detail>0?3:2);i++)part(wing,'crystal',i===0?'ivory':'gold',side*(.26+i*.24),.20+i*.19,-.04,.10,.37-i*.05,.10,0,0,-side*.52,.57,.55);
  }
  part(head,'energyArc','gold',0,.34,0,.25,.25,.25,0,Math.PI/2,0,.5,.25);
 }
}
export function guardianMaterials(phase){
 return phase>=3?{plate:'deepGold',overlay:'gold',trim:'ivory',core:'gold'}:phase===2?{plate:'slate',overlay:'marble',trim:'silver',core:'violet'}:{plate:'stone',overlay:'marble',trim:'gold',core:'purple'};
}
export function renderGuardianPhase(root,{phase,part,t,detail,reducedMotion,phaseTransition=0}){
 if(phase<2)return;
 const m=guardianMaterials(phase),count=detail>0?4:2,angle=reducedMotion?0:t*.48,unfold=reducedMotion?1:1-Math.min(1,phaseTransition/1.2);
 for(let i=0;i<count;i++){
  const a=i*2*Math.PI/count+angle,r=(phase===3?1.44:1.23)*(.62+.38*unfold);
  part(root,'crystal',m.core,Math.cos(a)*r,3.50+(reducedMotion?0:Math.sin(a*2)*.16),Math.sin(a)*r,.13,.34,.13,a,0,0,.49,.55);
 }
 if(detail>0)for(const side of [-1,1]){part(root,'guardianPlate',m.overlay,side*.90,2.75,-.31,.29,.51,.19,0,0,side*(.23+.12*unfold),.06,.68);part(root,'facet',m.core,side*.74,2.70,.63,.055,.20,.052,0,0,side*.42,.48,.55);}
 if(phase>=3){
  part(root,'energyArc','gold',0,4.19,-.09,.79,.79,.79,0,Math.PI/2,angle,.55,.35);
  if(detail>0)for(const side of [-1,1])part(root,'guardianPlate','gold',side*.86,2.85,-.38,.35,.63,.21,0,0,side*.18,.13,.65);
 }
}
