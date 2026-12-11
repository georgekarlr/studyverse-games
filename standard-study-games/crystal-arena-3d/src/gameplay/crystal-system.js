import {distance,CORE_RADIUS} from './arena-layout.js';
import {GOLEM_RULES,boundGolem,resetGolem,moveGolem} from './golem-movement.js';
import {CAST_COMBO,CAST_BUFFER,CAST_RESET} from './attack-combo.js';
// World ownership always means a living magical carrier, never a loose crystal.
const R=GOLEM_RULES,copy=c=>c?{...c}:null;
export function createCrystalSystem(options,layout){
 const crystals=options.map((o,i)=>({...o,...boundGolem(layout.spawns[i],layout,i),owner:'world',slot:i,availableAt:0,hitsLeft:R.hits}));
 for(const c of crystals)resetGolem(c,0);
 let revision=0,clock=0,attackAt=0,attackLock=null,pulse=null,queued=null,combo=0,lastCast=-Infinity,attackEvents=[];
 const held=()=>crystals.find(c=>c.owner==='player')||null,core=()=>crystals.filter(c=>c.owner==='core');
 const snapshot=()=>core().map(c=>c.id),atCore=p=>Math.hypot(p.x,p.z)<=CORE_RADIUS+.35;
 const available=c=>c.owner==='world'&&c.availableAt<=clock;
 function attackable(c){return available(c)&&(c.hitsLeft>0||!held());}
 function nearest(p){
  const locked=crystals.find(c=>c.id===attackLock&&attackable(c)&&distance(c,p)<=R.range);
  if(locked)return locked;let best=R.range,result=null;
  for(const c of crystals){if(!attackable(c))continue;const d=distance(p,c);if(d<best||d===best&&!result){best=d;result=c;}}return result;
 }
 function attackTarget(p){const c=nearest(p);return c?{kind:'attack',id:c.id,letter:c.letter,hitsLeft:c.hitsLeft}:null;}
 function target(p){const c=held();if(c)return {kind:atCore(p)?'deposit':'carry',id:c.id,letter:c.letter};if(atCore(p)&&core().length)return {kind:'manage'};return attackTarget(p);}
 function transfer(c,owner,pos=null,delay=0){
  if(pos){c.x=pos.x;c.z=pos.z;}c.owner=owner;c.availableAt=clock+delay;
  if(attackLock===c.id&&owner!=='world')attackLock=null;if(owner==='player'||owner==='core')c.hitsLeft=0;
  revision++;return {id:c.id,letter:c.letter,owner};
 }
 function groundPoint(p,ignore){
  const origin=boundGolem(p,layout,ignore?.slot??0),others=crystals.filter(c=>c!==ignore&&c.owner==='world'),clearance=q=>others.reduce((m,c)=>Math.min(m,distance(q,c)),Infinity);
  let best=origin,space=clearance(origin);if(space>=.95)return origin;
  for(let ring=1;ring<=4;ring++)for(let i=0;i<12;i++){const a=i*Math.PI/6,q=boundGolem({x:origin.x+Math.cos(a)*ring*.55,z:origin.z+Math.sin(a)*ring*.55},layout,ignore?.slot??0),s=clearance(q);if(s>=.95)return q;if(s>space){best=q;space=s;}}
  for(const point of layout.relocation){const q=boundGolem(point,layout),s=clearance(q);if(s>=.95)return q;if(s>space){best=q;space=s;}}
  return best;
 }
 function formGolem(c,p){
  const point=groundPoint(p,c);c.hitsLeft=R.hits;
  const result=transfer(c,'world',point,R.grace);resetGolem(c,clock,true);if(attackLock===c.id)attackLock=null;return result;
 }
 function execute(p,pressedId){
  const c=pressedId===null?nearest(p):crystals.find(v=>v.id===pressedId&&attackable(v)&&distance(v,p)<=R.range+.25);
  if(!c){attackLock=null;return {kind:'no_target'};}
  const stage=clock-lastCast>CAST_RESET?0:combo;combo=(stage+1)%CAST_COMBO.length;lastCast=clock;
  const cast=CAST_COMBO[stage];attackLock=c.id;attackAt=clock+cast.duration;
  if(c.hitsLeft>0)c.hitsLeft--;c.flashUntil=clock+.14;c.retreatUntil=Math.max(c.retreatUntil,clock+.6);
  pulse={from:{x:p.x,z:p.z},to:{x:c.x,z:c.z},start:clock,until:clock+cast.duration,combo:stage};revision++;
  if(c.hitsLeft===0){
   if(!held()){const result=transfer(c,'player');return {...result,kind:'pickup',hitsLeft:0};}
   attackLock=null;return {kind:'ready',id:c.id,letter:c.letter,hitsLeft:0};
  }
  return {kind:'hit',id:c.id,letter:c.letter,hitsLeft:c.hitsLeft};
 }
 function strike(p,pressedId=null){
  if(clock+1e-8<attackAt){
   if(!queued&&attackAt-clock<=CAST_BUFFER){queued={id:pressedId};return {kind:'queued'};}
   return {kind:'cooldown'};
  }
  queued=null;return execute(p,pressedId);
 }
 function cancelAttack(){queued=null;pulse=null;combo=0;lastCast=-Infinity;attackLock=null;attackEvents=[];}
 function interact(p,pressed=null){
  const t=pressed??target(p);if(!t)return {kind:null};if(t.kind==='manage')return !held()&&atCore(p)&&core().length?t:{kind:null};
  const c=held();if(t.kind==='deposit'&&c?.id===t.id&&atCore(p)){transfer(c,'core');return t;}return {kind:null};
 }
 function withdraw(id,p){if(held()||!atCore(p))return false;const c=crystals.find(c=>c.id===id&&c.owner==='core');if(!c)return false;transfer(c,'player');return true;}
 function reform(p){const c=held();if(!c)return null;formGolem(c,p);return c.letter;}
 function tick(dt,player){if(!Number.isFinite(dt)||dt<=0)return;clock+=dt;const world=crystals.filter(c=>c.owner==='world');for(const c of world)moveGolem(c,player,dt,clock,layout,world);if(pulse&&clock>=pulse.until)pulse=null;if(queued&&clock+1e-8>=attackAt){const next=queued;queued=null;attackEvents.push(execute(player,next.id));}}
 return {carried:()=>copy(held()),selected:()=>core().map(copy),snapshot,atCore,target,attackTarget,strike,interact,withdraw,reform,tick,
  cancelAttack,drainAttacks(){const events=attackEvents;attackEvents=[];return events;},attackRemaining:()=>Math.max(0,attackAt-clock),attackDuration:()=>pulse?pulse.until-pulse.start:R.cooldown,queued:()=>!!queued,pulse:()=>pulse?{from:{...pulse.from},to:{...pulse.to},combo:pulse.combo,progress:Math.max(0,Math.min(1,(clock-pulse.start)/(pulse.until-pulse.start)))}:null,
  revision:()=>revision,view:()=>crystals.map(c=>({...c,pickupReady:available(c),flash:c.flashUntil>clock}))};
}
