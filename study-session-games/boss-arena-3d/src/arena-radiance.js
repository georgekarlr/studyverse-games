// Bounded, presentation-only magic and phase accents. No simulation mutations.
import {transform} from './math3d.js';
const unit=x=>Math.max(0,Math.min(1,x||0));
const tint=kind=>kind==='heal'||kind==='barrier'||kind==='dash'||kind==='blink'?'cyan':kind==='awakening'||kind==='convergence'?'gold':kind==='shieldImpact'?'violet':'ice';
export function renderRadiance({world,draw,detail}){
 const {player,boss,t,reducedMotion}=world;
 const phase=world.phase||1,transition=unit((world.phaseTransition||0)/1.2);
 const color=phase>=3?'gold':'violet';
 if(transition>0&&!world.victory){
  const r=1.2+(1-transition)*.55;
  draw('energyArc',transform(boss.x,3.25,boss.z,r,r,r,0,Math.PI/2,reducedMotion?0:t*.8),color,.45+transition*.65,.2);
  if(detail>0&&!reducedMotion)for(let i=0;i<4;i++){
   const a=i*Math.PI/2+t*.75;
   draw('crystal',transform(boss.x+Math.cos(a)*r,3.15+Math.sin(a)*.3,boss.z+Math.sin(a)*r,.08,.22,.08,a),color,transition*.8,.5);
  }
 }
 const ga=world.guardianAction;
 if(ga&&!world.victory){
  const preparing=ga.kind==='dash_warning'||ga.kind==='blink_warning',travelling=ga.kind==='dash_travel'||ga.kind==='blink_travel';
  if(preparing||travelling){
   const blink=ga.kind.startsWith('blink'),c=blink?'violet':'gold',q=unit(ga.progress),r=preparing?.60+.35*q:.82;
   draw('energyArc',transform(boss.x,2.65,boss.z,r,r,r,0,Math.PI/2,reducedMotion?0:q*.8),c,.65+.35*q,.25);
   if(travelling&&ga.origin&&!reducedMotion){
    draw('energyArc',transform(ga.origin.x,2.25,ga.origin.z,.80,.80,.80,0,Math.PI/2,0),c,(1-q)*.8,.25);
    if(detail>0&&!blink)for(let i=1;i<=3;i++){const a=i*.20;draw('facet',transform(boss.x+(ga.origin.x-boss.x)*a,2.2,boss.z+(ga.origin.z-boss.z)*a,.09,.20,.09),c,(1-a)*.6,.25);}
   }
  }
 }
 const shield=world.guardianAegis;
 if(shield&&!world.victory){
  const flare=unit(shield.transition/.45),impact=unit(shield.flash/.24);
  if(shield.active&&(impact>0||flare>0)){
   const strength=Math.max(flare,impact),r=1.7+.18*(1-strength);
   draw('energyArc',transform(boss.x,2.55,boss.z,r,r,r,reducedMotion?0:t*.7,.30,0),'violet',.42+strength*.9,.25);
   if(detail>0)draw('energyArc',transform(boss.x,2.25,boss.z,r*.95,r*.95,r*.95,Math.PI/2,.65,0),'ice',strength*.65,.25);
  }
  if(!shield.active&&flare>0&&detail>0){
   const r=1.1+(1-flare)*.65;
   for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    draw('facet',transform(boss.x+Math.cos(a)*r,3.4+.3*flare,boss.z+Math.sin(a)*r,.075,.12,.075,a),'ivory',flare,.35);
   }
  }
 }
 for(const e of world.effects||[]){
  const life=unit(e.remaining/e.duration),progress=1-life,c=tint(e.kind);
  if(life<=0)continue;
  const y=1.15+(reducedMotion?0:progress*.65);
  if(e.kind==='dash'||e.kind==='blink'){
   draw('energyArc',transform(e.x,y,e.z,.35+.35*progress,.62,.38,0,0,reducedMotion?0:progress*1.1),c,life*.7,.15);
  }else if(e.kind==='heal'||e.kind==='barrier'||e.kind==='awakening'){
   const r=e.kind==='awakening'?.95:.65;
   draw('energyArc',transform(e.x,y,e.z,r,r,r,0,Math.PI/2,reducedMotion?0:t),c,life*.8,.2);
  }else{
   draw('facet',transform(e.x,e.kind==='impact'||e.kind==='shieldImpact'?2.6:y,e.z,.12+.09*life,.22,.12+.09*life),c,life*.9,.3);
  }
  if(detail>1&&!reducedMotion&&e.kind!=='shieldImpact')draw('facet',transform(e.x+.14,y+.25,e.z-.10,.045,.09,.045),c,life*.75,.2);
 }
 if(world.victory>0){
  const v=unit(world.victory),r=.45+v*.85;
  draw('energyArc',transform(player.x,2.0,player.z,r,r,r,0,Math.PI/2,reducedMotion?0:t*.5),'gold',.7,.2);
 }
}
