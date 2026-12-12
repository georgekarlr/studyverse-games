// Bounded, presentation-only magic and phase accents. No simulation mutations.
import {transform} from './math3d.js';
import {renderMobilityEcho} from './arena-mobility-visuals.js';
const unit=x=>Math.max(0,Math.min(1,x||0));
const tint=kind=>kind==='heal'||kind==='barrier'||kind==='dash'||kind==='blink'?'cyan':kind==='awakening'||kind==='convergence'?'gold':kind==='shieldImpact'?'violet':'ice';
export function renderRadiance({world,draw,detail,compose=(key,run)=>run(draw)}){
 const {player,boss,t,reducedMotion}=world;
 const phase=world.phase||1,transition=unit((world.phaseTransition||0)/1.2);
 const color=phase>=3?'gold':'violet';
 const spark=detail>1&&!reducedMotion;let echoCount=world.guardianAction?.kind==='blink_travel'?2:world.guardianAction?.kind==='dash_travel'?1:0;
 for(const e of world.effects||[])if(e.remaining>0&&(e.kind==='dash'||e.kind==='blink'||e.kind==='step'))echoCount++;
 function echo(kind,point,life,scale){if(spark&&echoCount===1&&life>0)compose('arc-spark',emit=>renderMobilityEcho(emit,kind,point,life,scale,reducedMotion,detail));else renderMobilityEcho(draw,kind,point,life,scale,reducedMotion,detail);}
 if(transition>0&&!world.victory){
  const r=1.2+(1-transition)*.55;
  const decorated=detail>0&&!reducedMotion,run=emit=>{emit('energyArc',transform(boss.x,3.25,boss.z,r,r,r,0,Math.PI/2,reducedMotion?0:t*.8),color,.45+transition*.65,.2);
   if(decorated)for(let i=0;i<4;i++){const a=i*Math.PI/2+t*.75;emit('crystal',transform(boss.x+Math.cos(a)*r,3.15+Math.sin(a)*.3,boss.z+Math.sin(a)*r,.08,.22,.08,a),color,transition*.8,.5);}
  };if(decorated)compose('phase-transition',run);else run(draw);
 }
 const ga=world.guardianAction;
 if(ga&&!world.victory){
  const preparing=ga.kind==='dash_warning'||ga.kind==='blink_warning',travelling=ga.kind==='dash_travel'||ga.kind==='blink_travel';
  if(preparing){
   const c=ga.kind==='blink_warning'?'violet':'gold',q=unit(ga.progress),r=.60+.35*q;
   draw('energyArc',transform(boss.x,2.65,boss.z,r,r,r,0,Math.PI/2,reducedMotion?0:q*.8),c,.65+.35*q,.25);
  }else if(travelling&&ga.origin){
   const kind=ga.kind==='blink_travel'?'blink':'dash',q=unit(ga.progress);
   echo(kind,ga.origin,1-q,2);
   if(kind==='blink')echo(kind,boss,1-q*.78,2);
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
  if(e.kind==='dash'||e.kind==='blink'||e.kind==='step'){
   echo(e.kind==='step'?'blink':e.kind,e,life,e.kind==='step'?2:1);continue;
  }else if(e.kind==='heal'||e.kind==='barrier'||e.kind==='awakening'){
   const r=e.kind==='awakening'?.95:.65;
   const run=emit=>{emit('energyArc',transform(e.x,y,e.z,r,r,r,0,Math.PI/2,reducedMotion?0:t),c,life*.8,.2);if(spark)emit('facet',transform(e.x+.14,y+.25,e.z-.10,.045,.09,.045),c,life*.75,.2);};if(spark)compose('arc-spark',run);else run(draw);continue;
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
