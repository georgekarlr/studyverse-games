// Self-contained fantasy game abilities; simulation time only, no host grading.
import {DIFFICULTIES,guardianPacing} from './arena-difficulty.js';
import {createFamiliars} from './arena-familiars.js';
export {DIFFICULTIES};
export const ABILITY_RULES=Object.freeze({barrierDuration:3,awakenDuration:6,awakenHeal:15,awakenPower:1.5,awakenMove:1.15,awakenTempo:1.2});
export const HERO_SKILLS=[
 {id:'dash',name:'Dash',key:'Shift',cooldown:3,glyph:'»',description:'Quick magical movement.'},
 {id:'blink',name:'Blink',key:'1',cooldown:8,glyph:'✧',description:'Teleport a short distance.'},
 {id:'barrier',name:'Aegis Shield',key:'2',cooldown:12,glyph:'◇',description:'Prevents vitality loss for 3 seconds.'},
 {id:'heal',name:'Heal',key:'3',cooldown:20,glyph:'+',description:'Restores up to 25 vitality.'},
 {id:'awakening',name:'Ascension',key:'R',cooldown:60,glyph:'☀',description:'At full study energy: 6 seconds of enhanced magic, +15 vitality and 3 seconds of protection.'}
];
export const GUARDIAN_SKILLS={orb:5,smash:8,step:12,shield:18,summon:25};
const bound=(p,r)=>{const n=Math.hypot(p.x,p.z);if(n>r){p.x*=r/n;p.z*=r/n;}};
export function createCooldowns(definitions){
 const timers=Object.fromEntries(Object.keys(definitions).map(k=>[k,0]));
 return {ready:k=>Object.hasOwn(timers,k)&&timers[k]<=0,use(k,multiplier=1){if(!this.ready(k))return false;timers[k]=definitions[k]*multiplier;return true;},tick(dt){for(const k in timers)timers[k]=Math.max(0,timers[k]-dt);},view:()=>({...timers})};
}
export function createArenaSkills({player,boss,heal=()=>{},damage=()=>true}){
 const hero=createCooldowns(Object.fromEntries(HERO_SKILLS.map(s=>[s.id,s.cooldown]))),guardian=createCooldowns(GUARDIAN_SKILLS);
 let difficulty='Normal',energy=0,barrier=0,awaken=0,blockedFlash=0,shield=0,elapsed=0,effects=[],pending=null,cycle=0,phase=1,dash=null;
 const config=()=>DIFFICULTIES[difficulty];
 function effect(kind,p,duration){effects.push({kind,x:p.x,z:p.z,remaining:duration,duration});effects=effects.slice(-12);}
 const familiars=createFamiliars({player,boss,onPulse:receive,onEffect:effect});
 function use(id,input={}){
   if(id==='awakening'&&energy<100)return false;
   if(dash&&(id==='dash'||id==='blink'))return false;
   if(!hero.use(id))return false;
   if(id==='dash'||id==='blink'){const x=Number(input.x)||0,z=Number(input.z)||0,n=Math.hypot(x,z);const origin={...player};const dx=n>.05?x/n:Math.sin(player.heading),dz=n>.05?z/n:Math.cos(player.heading);if(id==='dash'){dash={dx,dz,left:.22};effect(id,origin,.35);}else{player.x+=dx*3.8;player.z+=dz*3.8;bound(player,10.3);effect(id,origin,.35);effect(id,player,.45);}}
   else if(id==='barrier'){barrier=ABILITY_RULES.barrierDuration;blockedFlash=0;effect(id,player,.7);}
   else if(id==='heal'){heal(25);effect(id,player,.8);}
   else if(id==='awakening'){energy=0;awaken=ABILITY_RULES.awakenDuration;heal(ABILITY_RULES.awakenHeal);barrier=Math.max(barrier,ABILITY_RULES.barrierDuration);effect(id,player,1);}
   return true;
 }
 function reward(feedback){energy=Math.min(100,energy+(feedback.isCompletionOnly?20:feedback.isCorrect?35:feedback.score>0?15:0));}
 function receive(amount){if(config().scale===0)return true;if(barrier>0){if(amount>0)blockedFlash=.35;return true;}return damage(amount*config().scale);}
 function canGuardian(kind){return !pending&&guardian.ready(kind);}
 function markGuardian(kind){return guardian.use(kind,config().interval);}
 function resetTransient(){barrier=0;awaken=0;blockedFlash=0;shield=0;familiars.clear();effects=[];pending=null;elapsed=0;dash=null;}
 function tick(dt,ratio,basicAction='idle'){
   dt=Math.max(0,Math.min(.05,dt||0));hero.tick(dt);guardian.tick(dt);barrier=Math.max(0,barrier-dt);awaken=Math.max(0,awaken-dt);blockedFlash=Math.max(0,blockedFlash-dt);shield=Math.max(0,shield-dt);
   phase=Math.max(phase,ratio>.7?1:ratio>.4?2:3);
   if(dash){const amount=Math.min(dt,dash.left);player.x+=dash.dx*10*amount;player.z+=dash.dz*10*amount;bound(player,10.3);dash.left-=amount;if(dash.left<=0)dash=null;}
   effects=effects.filter(e=>(e.remaining-=dt)>0);
   elapsed+=dt;
   if(!pending&&elapsed>=4&&basicAction==='idle'){
     const choices=phase===1?['shield','step']:phase===2?['summon','shield','step']:['summon','shield','step'];
     for(let i=0;i<choices.length;i++){const id=choices[(cycle+i)%choices.length];if(!guardian.ready(id)||(id==='summon'&&familiars.count()>=config().cap))continue;cycle=(cycle+i+1)%choices.length;pending={id,left:1,x:boss.x,z:boss.z};elapsed=0;break;}
   }
   if(pending&&(pending.left-=dt)<=0){
     const p=pending;pending=null;markGuardian(p.id);effect(p.id,p,1);
     if(p.id==='shield')shield=3;
     if(p.id==='step'){const a=elapsed+cycle*2;boss.x+=Math.sin(a)*1.5;boss.z+=Math.cos(a)*1.5;bound(boss,8.8);effect('step',boss,.6);}
     if(p.id==='summon')familiars.spawn(config().cap);
   }
   if(!familiars.tick(dt))resetTransient();
 }
 return {use,reward,receive,tick,canGuardian,markGuardian,resetTransient,familiarTarget:()=>familiars.nearest(player),dispelFamiliar:id=>familiars.dispel(id,player),motionPacing:()=>guardianPacing(difficulty,phase),playerPacing:()=>({move:awaken>0?ABILITY_RULES.awakenMove:1,tempo:awaken>0?ABILITY_RULES.awakenTempo:1}),hitScale:()=> (awaken>0?ABILITY_RULES.awakenPower:1)*(shield>0?.5:1),setDifficulty(v){if(Object.hasOwn(DIFFICULTIES,v)){difficulty=v;familiars.trim(config().cap);}},view(){return {heroCooldowns:hero.view(),guardianCooldowns:guardian.view(),difficulty,energy,barrier,awaken,blockedFlash,shield,phase,dashing:!!dash,summons:familiars.view(),effects:effects.map(e=>({...e})),specialWarning:pending?{...pending}:null};}};
}
export function createSkillBar(activate){
 const root=document.createElement('div');root.className='ba-ability-controls';
 const status=document.createElement('div');status.className='ba-ability-status';
 const charge=document.createElement('div');charge.className='ba-ability-charge';charge.setAttribute('role','progressbar');charge.setAttribute('aria-label','Ascension study energy');charge.setAttribute('aria-valuemin','0');charge.setAttribute('aria-valuemax','100');
 const chargeText=document.createElement('span'),track=document.createElement('span'),fill=document.createElement('span');track.className='ba-ability-track';track.append(fill);charge.append(chargeText,track);
 const active=document.createElement('div');active.className='ba-ability-active';active.setAttribute('aria-label','Active abilities');
 const notice=document.createElement('div');notice.className='ba-ability-notice';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
 status.append(charge,active,notice);
 const bar=document.createElement('div');bar.className='ba-skill-bar';bar.setAttribute('aria-label','Special abilities');root.append(status,bar);
 const buttons=HERO_SKILLS.map(s=>{
   const b=document.createElement('button');b.type='button';b.className='ba-skill';b.dataset.skill=s.id;b.title=s.description;b.setAttribute('aria-label',s.name+' ('+s.key+'): '+s.description);
   const icon=document.createElement('span'),name=document.createElement('span'),timer=document.createElement('small');icon.textContent=s.glyph;icon.setAttribute('aria-hidden','true');name.textContent=s.name;timer.textContent=s.key;b.append(icon,name,timer);b.onclick=()=>activate(s.id);bar.append(b);return {s,b,timer};
 });
 let oldActive='',oldReady=false,oldBlocked=false;
 const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
 return {root,update(v,blocked){
  const energy=Math.max(0,Math.min(100,v.energy)),ready=energy===100&&v.heroCooldowns.awakening<=0;
  charge.setAttribute('aria-valuenow',String(energy));setText(chargeText,'Ascension '+energy+'%'+(ready?' · Ready':''));
  fill.style.width=energy+'%';charge.classList.toggle('ready',ready);
  const states=[v.barrier>0?'Aegis · '+Math.ceil(v.barrier)+'s':null,v.awaken>0?'Ascension · '+Math.ceil(v.awaken)+'s':null].filter(Boolean);
  setText(active,states.join('  |  '));active.hidden=!states.length;
  const signature=[v.barrier>0,v.awaken>0].join('|'),flash=v.blockedFlash>0;
  if(flash&&!oldBlocked)setText(notice,'Aegis protected your vitality');
  else if(signature!==oldActive)setText(notice,v.awaken>0?'Ascension active':v.barrier>0?'Aegis active':'');
  else if(ready&&!oldReady)setText(notice,'Ascension ready — press R');
  else if(!flash&&oldBlocked)setText(notice,'');
  oldActive=signature;oldReady=ready;oldBlocked=flash;notice.hidden=!notice.textContent;
  for(const {s,b,timer} of buttons){
   const left=v.heroCooldowns[s.id],locked=s.id==='awakening'&&energy<100,seconds=s.id==='barrier'?v.barrier:s.id==='awakening'?v.awaken:0;
   b.disabled=blocked||left>0||locked;
   const text=seconds>0?'Active '+Math.ceil(seconds)+'s':left>0?Math.ceil(left)+'s':locked?energy+'%':s.key+' · Ready';
   setText(timer,text);b.classList.toggle('active',seconds>0);b.classList.toggle('ready',!b.disabled);
   b.style.setProperty('--recovery',String(1-left/s.cooldown));
  }
 }};
}
