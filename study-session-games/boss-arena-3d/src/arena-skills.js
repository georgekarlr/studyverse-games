// Self-contained fantasy game abilities; simulation time only, no host grading.
export const HERO_SKILLS=[
 {id:'dash',name:'Dash',key:'Shift',cooldown:3,glyph:'»'},
 {id:'blink',name:'Blink',key:'1',cooldown:8,glyph:'✧'},
 {id:'barrier',name:'Barrier',key:'2',cooldown:12,glyph:'◇'},
 {id:'heal',name:'Heal',key:'3',cooldown:20,glyph:'+'},
 {id:'awakening',name:'Awaken',key:'R',cooldown:60,glyph:'☀'}
];
export const GUARDIAN_SKILLS={orb:5,smash:8,step:12,shield:18,summon:25,storm:35};
export const DIFFICULTIES={Relaxed:{scale:0,cap:1,interval:1.4},Normal:{scale:1,cap:2,interval:1},Hard:{scale:1.25,cap:3,interval:.85},Legendary:{scale:1.5,cap:4,interval:.7}};
const bound=(p,r)=>{const n=Math.hypot(p.x,p.z);if(n>r){p.x*=r/n;p.z*=r/n;}};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function createCooldowns(definitions){
 const timers=Object.fromEntries(Object.keys(definitions).map(k=>[k,0]));
 return {ready:k=>Object.hasOwn(timers,k)&&timers[k]<=0,use(k,multiplier=1){if(!this.ready(k))return false;timers[k]=definitions[k]*multiplier;return true;},tick(dt){for(const k in timers)timers[k]=Math.max(0,timers[k]-dt);},view:()=>({...timers})};
}
export function createArenaSkills({player,boss,heal=()=>{},damage=()=>true}){
 const hero=createCooldowns(Object.fromEntries(HERO_SKILLS.map(s=>[s.id,s.cooldown]))),guardian=createCooldowns(GUARDIAN_SKILLS);
 let difficulty='Normal',energy=0,barrier=0,awaken=0,shield=0,elapsed=0,summons=[],effects=[],pending=null,cycle=0,phase=1,dash=null;
 const config=()=>DIFFICULTIES[difficulty];
 function effect(kind,p,duration){effects.push({kind,x:p.x,z:p.z,remaining:duration,duration});effects=effects.slice(-12);}
 function use(id,input={}){
   if(id==='awakening'&&energy<100)return false;
   if(dash&&(id==='dash'||id==='blink'))return false;
   if(!hero.use(id))return false;
   if(id==='dash'||id==='blink'){const x=Number(input.x)||0,z=Number(input.z)||0,n=Math.hypot(x,z);const origin={...player};const dx=n>.05?x/n:Math.sin(player.heading),dz=n>.05?z/n:Math.cos(player.heading);if(id==='dash'){dash={dx,dz,left:.22};effect(id,origin,.35);}else{player.x+=dx*3.8;player.z+=dz*3.8;bound(player,10.3);effect(id,origin,.35);effect(id,player,.45);}}
   else if(id==='barrier'){barrier=3;effect(id,player,.7);}
   else if(id==='heal'){heal(25);effect(id,player,.8);}
   else if(id==='awakening'){energy=0;awaken=6;heal(15);barrier=Math.max(barrier,3);effect(id,player,1);}
   return true;
 }
 function reward(feedback){energy=Math.min(100,energy+(feedback.isCompletionOnly?20:feedback.isCorrect?35:feedback.score>0?15:0));}
 function receive(amount){return barrier>0||config().scale===0?true:damage(amount*config().scale);}
 function canGuardian(kind){return !pending&&guardian.ready(kind);}
 function markGuardian(kind){return guardian.use(kind,config().interval);}
 function resetTransient(){barrier=0;awaken=0;shield=0;summons=[];effects=[];pending=null;elapsed=0;dash=null;}
 function tick(dt,ratio,basicAction='idle'){
   dt=Math.max(0,Math.min(.05,dt||0));hero.tick(dt);guardian.tick(dt);barrier=Math.max(0,barrier-dt);awaken=Math.max(0,awaken-dt);shield=Math.max(0,shield-dt);
   phase=Math.max(phase,ratio>.7?1:ratio>.4?2:3);
   if(dash){const amount=Math.min(dt,dash.left);player.x+=dash.dx*10*amount;player.z+=dash.dz*10*amount;bound(player,10.3);dash.left-=amount;if(dash.left<=0)dash=null;}
   effects=effects.filter(e=>(e.remaining-=dt)>0);
   elapsed+=dt;
   if(!pending&&elapsed>=4&&basicAction==='idle'){
     const choices=phase===1?['shield','step']:phase===2?['summon','shield','step']:['summon','storm','shield','step'];
     for(let i=0;i<choices.length;i++){const id=choices[(cycle+i)%choices.length];if(!guardian.ready(id)||(id==='summon'&&summons.length>=config().cap))continue;cycle=(cycle+i+1)%choices.length;pending={id,left:1,x:boss.x,z:boss.z};elapsed=0;break;}
   }
   if(pending&&(pending.left-=dt)<=0){
     const p=pending;pending=null;markGuardian(p.id);effect(p.id,p,1);
     if(p.id==='shield')shield=3;
     if(p.id==='step'){const a=elapsed+cycle*2;boss.x+=Math.sin(a)*1.5;boss.z+=Math.cos(a)*1.5;bound(boss,8.8);effect('step',boss,.6);}
     if(p.id==='summon'){for(let i=summons.length;i<config().cap;i++){const a=i*2.4;summons.push({kind:['Crystal Minion','Astral Wisp','Stone Familiar'][i%3],x:boss.x+Math.sin(a)*2,z:boss.z+Math.cos(a)*2,age:0});bound(summons.at(-1),9.6);}}
     if(p.id==='storm'){effect('storm',p,2);if(distance(player,p)<1.8&&receive(6)===false){resetTransient();return;}}
   }
   for(const f of summons){
     f.age+=dt;
     // Small, clearly fictional roaming creatures. A luminous proximity cue
     // precedes a single abstract encounter effect; creatures then disperse.
     const range=distance(f,player);
     if(f.kind==='Crystal Minion'&&range>1.3){f.x+=(player.x-f.x)/range*dt*.7;f.z+=(player.z-f.z)/range*dt*.7;}
     else if(f.kind!=='Crystal Minion'){const a=f.age*.8,pace=f.kind==='Stone Familiar'?.25:.55;f.x+=Math.cos(a)*dt*pace;f.z+=Math.sin(a)*dt*pace;}
     bound(f,9.6);
     f.warning=range<1.35?(f.warning||0)+dt:0;
     if(f.warning>=.8){f.age=24;effect('familiar',f,.5);if(receive(4)===false){resetTransient();return;}}
   }
   summons=summons.filter(f=>f.age<24);
 }
 return {use,reward,receive,tick,canGuardian,markGuardian,resetTransient,hitScale:()=> (awaken>0?1.5:1)*(shield>0?.5:1),setDifficulty(v){if(Object.hasOwn(DIFFICULTIES,v)){difficulty=v;summons=summons.slice(0,config().cap);}},view(){return {heroCooldowns:hero.view(),guardianCooldowns:guardian.view(),difficulty,energy,barrier,awaken,shield,phase,dashing:!!dash,summons:summons.map(f=>({...f})),effects:effects.map(e=>({...e})),specialWarning:pending?{...pending}:null};}};
}
export function createSkillBar(activate){
 const root=document.createElement('div');root.className='ba-skill-bar';root.setAttribute('aria-label','Special abilities');
 const buttons=HERO_SKILLS.map(s=>{const b=document.createElement('button');b.type='button';b.className='ba-skill';b.dataset.skill=s.id;b.setAttribute('aria-label',s.name+' ('+s.key+')');const icon=document.createElement('span'),name=document.createElement('span'),status=document.createElement('small');icon.textContent=s.glyph;name.textContent=s.name;status.textContent=s.key;b.append(icon,name,status);b.onclick=()=>activate(s.id);root.append(b);return {s,b,status};});
 return {root,update(v,blocked){for(const {s,b,status} of buttons){const left=v.heroCooldowns[s.id],locked=s.id==='awakening'&&v.energy<100;b.disabled=blocked||left>0||locked;const text=left>0?Math.ceil(left)+'s':locked?v.energy+'%':s.key;if(status.textContent!==text)status.textContent=text;b.style.setProperty('--recovery',String(1-left/s.cooldown));}}};
}
