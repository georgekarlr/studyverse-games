import {distance,CORE_RADIUS,INTERACT_RADIUS,boundPoint} from './arena-layout.js';
// All selection derives from ownership. A crystal always exists exactly once.
export function createCrystalSystem(options,layout){
 const crystals=options.map((o,i)=>({...o,...layout.spawns[i],owner:'world'}));
 let revision=0;
 const carried=()=>crystals.find(c=>c.owner==='player')||null;
 const selected=()=>crystals.filter(c=>c.owner==='core');
 const snapshot=()=>selected().map(c=>c.id);
 const atCore=p=>Math.hypot(p.x,p.z)<=CORE_RADIUS+.35;
 function nearest(p){let result=null,best=INTERACT_RADIUS;for(const c of crystals){if(c.owner!=='world')continue;const d=distance(p,c);if(d<=best){best=d;result=c;}}return result;}
 function interaction(p){const held=carried();return held?(atCore(p)?'deposit':null):(nearest(p)?'pickup':atCore(p)&&selected().length?'manage':null);}
 function interact(p){
  const kind=interaction(p),held=carried();
  if(kind==='deposit'){held.owner='core';revision++;return {kind,letter:held.letter};}
  if(kind==='pickup'){const c=nearest(p);c.owner='player';revision++;return {kind,letter:c.letter};}
  return {kind};
 }
 function withdraw(id,p){
  if(carried()||!atCore(p))return false;
  const c=crystals.find(c=>c.id===id&&c.owner==='core');if(!c)return false;c.owner='player';revision++;return true;
 }
 function drop(p){
  const c=carried();if(!c)return null;
  Object.assign(c,boundPoint(p,layout.waveRadius-.3),{owner:'world'});revision++;return c.letter;
 }
 return {carried,selected,snapshot,atCore,nearest,interaction,interact,withdraw,drop,revision:()=>revision,
  view:()=>crystals.map(c=>({...c}))};
}
