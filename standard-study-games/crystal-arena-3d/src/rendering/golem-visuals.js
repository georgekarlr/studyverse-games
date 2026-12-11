import {CAST_COMBO} from '../gameplay/attack-combo.js';
// Stone constructs built from the existing rigid mesh library, no extra assets.
export function renderGolem(view,c,reduced,add){
 const a=c.heading||0,t=reduced?0:c.gait,bob=reduced?0:Math.abs(Math.sin(t))*.035,flash=c.flash?.8:0;
 const part=(mesh,color,dx,y,dz,sx,sy,sz,pitch=0,glow=0)=>add(mesh,color,c.x+dx*Math.cos(a)+dz*Math.sin(a),y+bob,c.z-dx*Math.sin(a)+dz*Math.cos(a),sx,sy,sz,a,glow+flash,.32,0,pitch);
 add('disc','dark',c.x,.008,c.z,.55,1,.48);
 part('guardianCarapace','stone',0,.91,0,.43,.48,.29);
 part('guardianPlate','gold',0,1.03,.25,.31,.28,.065);
 part('helmet','slate',0,1.48,0,.25,.23,.23);
 part('facet','ice',0,1.49,.22,.15,.04,.06,0,.6);
 for(const side of [-1,1]){
  const swing=Math.sin(t+(side>0?Math.PI:0))*.22;
  part('shoulder','stone',side*.49,1.14,0,.21,.23,.23,swing);
  part('greave','slate',side*.54,.77,-swing*.22,.15,.26,.16,swing);
  part('greave','stone',side*.23,.36,swing*.33,.19,.29,.19,-swing);
  part('plinth','slate',side*.23,.10,swing*.38+.06,.22,.09,.26);
 }
 if(view.attackTarget?.id===c.id)add('ring','ice',c.x,.045,c.z,.68,.3,.68,0,.9,.2,3);
 else if(c.hitsLeft===0||!c.pickupReady)add('ring','gold',c.x,.045,c.z,.64,.3,.64,0,.5,.3,1);
}
export function renderPlayerPulse(view,reduced,add){
 const p=view.pulse;if(!p)return;const t=reduced?1:p.progress,x=p.from.x+(p.to.x-p.from.x)*t,z=p.from.z+(p.to.z-p.from.z)*t;
 const color=CAST_COMBO[p.combo]?.color||'ice';add('answerGem',color,x,.94,z,.14,.15,.14,0,1.1,.1,3);
 add('ring',color,p.to.x,.06,p.to.z,.44+t*.4,.34,.44+t*.4,0,.7*(1-t),.1,3);
}
