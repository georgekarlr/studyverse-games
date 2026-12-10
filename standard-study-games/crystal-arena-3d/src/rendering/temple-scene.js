import {renderAmbient,renderMobility,renderTransfer} from './presentation-effects.js';
import {renderHazards} from './hazard-visuals.js';
import {renderWraith} from './wraith-visuals.js';
// Immutable celestial architecture plus dynamic character/crystal commands.
export const palette={slate:[.20,.27,.32],stone:[.33,.40,.43],gold:[.72,.54,.29],silver:[.64,.72,.74],ice:[.29,.78,.96],violet:[.56,.34,.79],indigo:[.17,.23,.38],dark:[.08,.13,.17],ivory:[.84,.80,.65],amber:[.96,.43,.12]};
const cmd=(mesh,color,x,y,z,sx,sy,sz,angle=0,glow=0,metal=0,layer=0,pitch=0)=>({mesh,color:palette[color],x,y,z,sx,sy,sz,angle,glow,metal,layer,pitch});
export function createTemple(layout){
 const r=layout.radius,commands=[];
 const add=(...a)=>commands.push(cmd(...a));
 add('plinth','slate',0,-.55,0,r+.3,.54,r+.3,0,0,.12,0);
 // Circular top extends beyond the octagonal base, with a gold rim and slate inlays.
 add('disc','stone',0,0,0,r,1,r,0,0,.1,0);
 for(let i=0;i<24;i++){const a=i*Math.PI/12,rr=r-.65;add('reliefSeal','gold',Math.cos(a)*rr,.033,Math.sin(a)*rr,.23,.022,.23,a,.04,.6,1);}
 for(const v of [3.0,layout.waveRadius,r-.15])add('ring',v===layout.waveRadius?'violet':'gold',0,.025,0,v,.16,v,0,v===layout.waveRadius?.32:.08,.55,1);
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,x=Math.cos(a)*(r+.65),z=Math.sin(a)*(r+.65),h=i%2?2.2:3.1;
  add('plinth','gold',x,.16,z,.65,.16,.65,a,0,.65,1);
  add('templeColumn','slate',x,h*.5+.25,z,.44,h*.5,.44,a,0,.22,0);
  add('reliefSeal','gold',x,h*.67,z,.47,.045,.47,a,0,.75,1);
  for(const y of [.43,h*.65,h+.18])add('plinth','gold',x,y,z,.48,.09,.48,a,0,.7,1);
  add('crystal',i%4===0?'violet':'ice',x,h+.58,z,.17,.37,.17,a,.62,.2,3);
  const b=a+.12;add('facet','gold',Math.cos(b)*(r-2),.045,Math.sin(b)*(r-2),.16,.035,.52,-b,0,.6,1);
 }
 add('ring','ice',layout.start.x,.045,layout.start.z,.46,.24,.46,0,.55,.3,3);
 add('altarCrown','gold',0,.26,0,1.44,.26,1.44,0,0,.7,1);
 add('reliefSeal','silver',0,.56,0,1.15,.055,1.15,0,0,.75,1);
 add('plinth','slate',0,.48,0,.83,.25,.83,Math.PI/8,0,.4,0);
 add('answerGem','ice',0,1.17,0,.34,.68,.34,Math.PI/8,.7,.3,3);
 add('ring','ice',0,.77,0,.9,.16,.9,0,.4,.3,3);
 return commands;
}
export function dynamicScene(view,reduced=false,crystalVisuals=[],pose){
 const c=[],add=(...a)=>c.push(cmd(...a)),p=view.player,a=p.heading;
 const held=view.crystals.some(c=>c.owner==='player');
 const actor=(mesh,color,dx,y,dz,sx,sy,sz,glow=0,metal=.3,pitch=0)=>add(mesh,color,p.x+dx*Math.cos(a)+dz*Math.sin(a),y+pose.body,p.z-dx*Math.sin(a)+dz*Math.cos(a),sx,sy,sz,a,glow,metal,2,pitch);
 add('disc','dark',p.x,.008,p.z,.52,1,.34,0,0,0,0);
 actor('heroCuirass','indigo',0,.98,0,.29,.36,.19,0,.3,pose.lean);
 actor('guardianPlate','gold',0,1.08,.12,.28,.27,.09,0,.8,pose.lean);
 actor('heroHelm','gold',0,1.49,0,.22,.24,.21,0,.75);
 actor('facet','ice',0,1.49,.19,.13,.035,.035,.65,.2);
 for(const limb of pose.arms){
  const {side,shoulder,elbow}=limb,sy=1.18,sz=0,upper=.23,lower=.21;
  const ey=sy-upper*Math.cos(shoulder),ez=sz-upper*Math.sin(shoulder),angle=shoulder-elbow;
  actor('shoulder','gold',side*.35,sy,sz,.16,.15,.18,0,.7,shoulder);
  actor('greave','slate',side*.36,(sy+ey)*.5,(sz+ez)*.5,.10,upper*.62,.105,0,.3,shoulder);
  actor('greave','gold',side*.36,ey-lower*Math.cos(angle)*.5,ez-lower*Math.sin(angle)*.5,.09,lower*.61,.10,0,.6,angle);
 }
 for(const limb of pose.legs){
  const {side,thigh,knee,lift}=limb,hip=.73,upper=.31,lower=.30,ky=hip-upper*Math.cos(thigh),kz=-upper*Math.sin(thigh),ankle=thigh+knee;
  actor('greave','slate',side*.14,(hip+ky)*.5,kz*.5,.12,upper*.63,.14,0,.3,thigh);
  actor('greave','gold',side*.14,ky-lower*Math.cos(ankle)*.5,kz-lower*Math.sin(ankle)*.5,.12,lower*.66,.13,0,.65,ankle);
  actor('plinth','slate',side*.14,Math.max(.09,ky-lower*Math.cos(ankle))+lift,kz-lower*Math.sin(ankle)+.09,.14,.08,.21,0,.3);
 }
 renderMobility(view,reduced,add);
 const guardian=view.hazards.guardian;
 const cast=view.hazards.orbWarning||view.hazards.wave?.warning,breath=reduced?0:Math.sin(view.elapsed*2)*.025;
 add('guardianCarapace','gold',guardian.x,1.25+breath,guardian.z,.62,.65,.42,0,cast?.12:0,.75,2,cast&&!reduced?-.10:0);
 add('guardianCrown','gold',guardian.x,2.11,guardian.z,.38,.45,.34,0,0,.7,2);
 add('crystal','ice',guardian.x,1.35,guardian.z+.42,.17,.28,.09,0,.7,.35,3);
 for(const side of [-1,1]){add('shoulder','gold',guardian.x+side*.77,1.42+breath,guardian.z,.27,.3,.34,0,0,.6,2);add('greave','gold',guardian.x+side*.83,cast?1.23:.98,guardian.z+(cast?.32:0),.17,.36,.19,0,cast?.15:0,.6,2,cast&&!reduced?-.65:0);}
 const target=view.interaction;
 for(const crystal of crystalVisuals){
  const aimed=target?.kind==='pickup'&&target.id===crystal.id;
  if(crystal.owner==='world'){
   const ground=view.crystals[crystal.slot];add('plinth','slate',ground.x,.1,ground.z,.33,.1,.33,0,0,.2,0);
   if(aimed)add('ring','ice',ground.x,.025,ground.z,.65,.34,.65,0,.95,.3,3);
   else if(!crystal.pickupReady)add('ring','gold',ground.x,.025,ground.z,.46,.24,.46,0,.50,.3,1);
  }
  add('answerGem','ice',crystal.x,crystal.y,crystal.z,crystal.sx,crystal.sy,crystal.sz,crystal.angle,aimed?.9:.55,.30,3);
 }
 if(target?.kind==='deposit'||target?.kind==='manage')add('ring','ice',0,.045,0,1.94,.28,1.94,0,.9,.3,3);
 renderHazards(view,reduced,add);renderWraith(view,reduced,add);renderAmbient(view,reduced,add);renderTransfer(view,crystalVisuals,reduced,add);
 return c;
}
