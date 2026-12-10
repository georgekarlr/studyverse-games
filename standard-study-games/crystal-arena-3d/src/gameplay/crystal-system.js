import {distance,CORE_RADIUS,INTERACT_RADIUS,INTERACT_PRESS_GRACE,boundPoint} from './arena-layout.js';
// The only authority for crystal locations, ownership and the academic selection.
const DROP_PROTECTION=.35,MIN_SEPARATION=.82;
const copy=c=>c?{...c}:null;
export function createCrystalSystem(options,layout){
 const crystals=options.map((o,i)=>({...o,...layout.spawns[i],owner:'world',slot:i,availableAt:0}));
 let revision=0,clock=0;
 const held=()=>crystals.find(c=>c.owner==='player')||null;
 const core=()=>crystals.filter(c=>c.owner==='core');
 const stolen=()=>crystals.find(c=>c.owner==='thief')||null;
 const snapshot=()=>core().map(c=>c.id);
 const atCore=p=>Math.hypot(p.x,p.z)<=CORE_RADIUS+.35;
 function nearestWorld(p){let result=null,best=INTERACT_RADIUS;for(const c of crystals){if(c.owner!=='world'||c.availableAt>clock)continue;const d=distance(p,c);if(d<best||d===best&&!result){best=d;result=c;}}return result;}
 function target(p){
  const carried=held();
  if(carried)return {kind:atCore(p)?'deposit':'drop',id:carried.id,letter:carried.letter};
  const next=nearestWorld(p);
  if(next)return {kind:'pickup',id:next.id,letter:next.letter};
  if(atCore(p)&&core().length)return {kind:'manage'};
  return null;
 }
 function interaction(p){return target(p)?.kind||null;}
 function transfer(c,owner,pos=null,delay=0){
  if(pos){c.x=pos.x;c.z=pos.z;}c.owner=owner;c.availableAt=clock+delay;revision++;
  return {id:c.id,letter:c.letter,owner};
 }
 // Pick a legal, separate ground position close to the requested location.
 // Candidate sampling is bounded; even a crowded arena retains every crystal.
 function groundPoint(p,ignore){
  const max=layout.waveRadius-.36,min=CORE_RADIUS+.75;
  let origin=boundPoint({x:Number.isFinite(p.x)?p.x:0,z:Number.isFinite(p.z)?p.z:0},max);
  const d=Math.hypot(origin.x,origin.z);if(d<min){const a=d>.001?Math.atan2(origin.z,origin.x):0;origin={x:Math.cos(a)*min,z:Math.sin(a)*min};}
  const others=crystals.filter(c=>c!==ignore&&c.owner==='world');
  const legal=q=>Math.hypot(q.x,q.z)>=min-.00001&&Math.hypot(q.x,q.z)<=max+.00001;
  const clearance=q=>others.reduce((m,c)=>Math.min(m,distance(q,c)),Infinity);
  let best=origin,space=clearance(origin);
  if(space>=MIN_SEPARATION)return origin;
  for(let ring=1;ring<=4;ring++)for(let i=0;i<12;i++){
   const a=i*Math.PI/6,q={x:origin.x+Math.cos(a)*ring*.55,z:origin.z+Math.sin(a)*ring*.55};
   if(!legal(q))continue;const c=clearance(q);if(c>=MIN_SEPARATION)return q;if(c>space){space=c;best=q;}
  }
  for(const q of layout.relocation){if(!legal(q))continue;const c=clearance(q);if(c>=MIN_SEPARATION)return {...q};if(c>space){space=c;best=q;}}
  return {...best};
 }
 // A touch press can finish a few frames after the highlight was shown.
 // Validate the original target against current ownership and a small reach margin.
 // Never switch to another crystal or turn a stale pickup into a drop.
 function interact(p,pressed=null){
  const t=pressed??target(p);if(!t)return {kind:null};
  if(t.kind==='manage')return !held()&&atCore(p)&&core().length?t:{kind:null};
  const c=crystals.find(v=>v.id===t.id);if(!c)return {kind:null};
  if(t.kind==='deposit'&&held()===c&&atCore(p)){transfer(c,'core');return t;}
  if(t.kind==='pickup'&&!held()&&c.owner==='world'&&c.availableAt<=clock&&distance(p,c)<=INTERACT_RADIUS+(pressed?INTERACT_PRESS_GRACE:0)){transfer(c,'player');return t;}
  if(t.kind==='drop'&&held()===c&&!atCore(p)){drop(p);return t;}
  return {kind:null};
 }
 function withdraw(id,p){
  if(held()||!atCore(p))return false;
  const c=crystals.find(c=>c.id===id&&c.owner==='core');if(!c)return false;transfer(c,'player');return true;
 }
 function drop(p){
  const c=held();if(!c)return null;
  transfer(c,'world',groundPoint(p,c),DROP_PROTECTION);return c.letter;
 }
 function claim(id,position){
  if(stolen())return null;
  const c=crystals.find(v=>v.id===id&&v.owner==='world'&&v.availableAt<=clock);
  if(!c||distance(c,position)>1.05)return null;
  return transfer(c,'thief');
 }
 // Explicit arcade contact transfers a held crystal through the ground state
 // before the wraith takes possession. The player cannot duplicate it.
 function claimDropped(id,position){
  if(stolen())return null;
  const c=crystals.find(v=>v.id===id&&v.owner==='world');
  if(!c||distance(c,position)>3.1)return null;
  return transfer(c,'thief');
 }
 function stealCore(position){
  if(stolen()||!atCore(position))return null;
  const c=core()[0];return c?transfer(c,'thief'):null;
 }
 function releaseThief(position){const c=stolen();return c?transfer(c,'world',groundPoint(position,c),DROP_PROTECTION):null;}
 function relocationFor(position){
  const candidates=layout.relocation.map(q=>groundPoint(q,stolen()));
  candidates.sort((a,b)=>distance(b,position)-distance(a,position));
  return {...candidates[0]};
 }
 function tick(dt){if(Number.isFinite(dt)&&dt>0)clock+=dt;}
 return {carried:()=>copy(held()),selected:()=>core().map(copy),snapshot,atCore,nearest:p=>copy(nearestWorld(p)),interaction,target,interact,withdraw,drop,tick,thiefHeld:()=>copy(stolen()),claim,claimDropped,stealCore,releaseThief,relocationFor,
  revision:()=>revision,view:()=>crystals.map(c=>({...c,pickupReady:c.owner==='world'&&c.availableAt<=clock}))};
}
