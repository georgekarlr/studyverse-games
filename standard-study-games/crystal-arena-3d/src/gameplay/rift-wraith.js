import {distance,boundPoint} from './arena-layout.js';
// Fantasy arcade opponent. Clock boundaries are authoritative; the renderer is read-only.
export const WRAITH_RULES=Object.freeze({active:8,hidden:8,appear:.30,warning:.65,relocate:.48,rest:.65,speed:6.5});
const R=WRAITH_RULES;
export function createRiftWraith(layout,crystals,contact){
 let clock=0,active=true,phase='appear',age=0,heading=0,target=null,journey=null,events=[],cycleIndex=0;
 let position={...layout.relocation[0]},effects=[];
 function emit(kind,letter=null){events.push({kind,letter});if(events.length>8)events.shift();}
 function change(next){phase=next;age=0;}
 function effect(kind,p){effects.push({kind,x:p.x,z:p.z,left:.35});if(effects.length>8)effects.shift();}
 function appear(){position={...layout.relocation[(cycleIndex*5)%layout.relocation.length]};target=null;journey=null;change('appear');effect('appear',position);emit('appeared');}
 function vanish(){const c=crystals.releaseThief(position);if(c)emit('relocated',c.letter);effect('vanish',position);target=null;journey=null;change('hidden');emit('hidden');}
 function move(to,dt){const d=distance(position,to);if(d<.001)return;const k=Math.min(1,R.speed*dt/d);heading=Math.atan2(to.x-position.x,to.z-position.z);position=boundPoint({x:position.x+(to.x-position.x)*k,z:position.z+(to.z-position.z)*k},layout.waveRadius-.35);}
 function relocate(player,c){if(!c){change('rest');return;}emit('stolen',c.letter);journey={from:{...position},to:crystals.relocationFor(player)};change('relocate');}
 function choose(player){
  const world=crystals.view().filter(c=>c.owner==='world'&&c.pickupReady);
  if(crystals.carried()){target={kind:'player'};change('approach');}
  else if(world.length){target={kind:'world',id:world[cycleIndex%world.length].id};change('approach');}
  else if(crystals.selected().length){target={kind:'core'};change('approach');}
  else change('rest');
 }
 function tick(dt,player){
  const oldActive=active;clock+=dt;const cycle=Math.floor((clock+1e-8)/(R.active+R.hidden)),within=clock-cycle*(R.active+R.hidden);active=within<R.active-1e-8;
  for(const e of effects)e.left-=dt;effects=effects.filter(e=>e.left>0);
  if(active!==oldActive){cycleIndex=cycle;if(active)appear();else vanish();return;}
  if(!active)return;age+=dt;
  switch(phase){
   case 'appear':if(age>=R.appear)change('search');break;
   case 'search':choose(player);break;
   case 'approach':{
    if(target?.kind==='player'){
     if(!crystals.carried()){change('search');break;}
     move(player,dt);if(distance(position,player)<=1.1)change('warning');
    }else if(target?.kind==='world'){
     const c=crystals.view().find(v=>v.id===target.id&&v.owner==='world'&&v.pickupReady);
     if(!c){change('search');break;}move(c,dt);if(distance(position,c)<=.85)relocate(player,crystals.claim(c.id,position));
    }else if(target?.kind==='core'){
     move({x:0,z:0},dt);if(crystals.atCore(position))relocate(player,crystals.stealCore(position));
    }else change('search');break;
   }
   case 'warning':{
    // A stationary, visible magical pulse; no tracking during the warning.
    if(age>=R.warning){
     const result=distance(position,player)<=1.65?contact('wraith'):null;
     const c=result?.id?crystals.claimDropped(result.id,position):null;
     effect('pulse',position);relocate(player,c);
    }break;
   }
   case 'relocate':{
    if(!journey||!crystals.thiefHeld()){change('rest');break;}
    const t=Math.min(1,age/R.relocate),q=t*t*(3-2*t);
    heading=Math.atan2(journey.to.x-journey.from.x,journey.to.z-journey.from.z);
    position={x:journey.from.x+(journey.to.x-journey.from.x)*q,z:journey.from.z+(journey.to.z-journey.from.z)*q};
    if(t>=1){const c=crystals.releaseThief(position);if(c)emit('relocated',c.letter);journey=null;change('rest');}break;
   }
   case 'rest':if(age>=R.rest)change('search');break;
  }
 }
 function status(){const t=((clock%(R.active+R.hidden))+(R.active+R.hidden))%(R.active+R.hidden),remaining=active?R.active-t:R.active+R.hidden-t;return {active,phase,remaining:Math.max(0,Math.min(8,remaining)),progress:Math.max(0,Math.min(1,remaining/8))};}
 return {tick,status,view:()=>({...status(),...position,heading,age,carried:crystals.thiefHeld()?.letter??null,effects:effects.map(e=>({...e}))}),drain(){const result=events;events=[];return result;}};
}
