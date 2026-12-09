import {createArenaSkills,createCooldowns,DIFFICULTIES} from '../src/arena-skills.js';
import {createEncounter} from '../src/encounter-state.js';
export function runSkillChecks(){
 let checks=0;const check=(v,msg)=>{if(!v)throw Error(msg);checks++;};
 const cd=createCooldowns({a:3,b:8});check(cd.use('a')&&!cd.use('a')&&cd.ready('b'),'Independent cooldowns');cd.tick(3);check(cd.ready('a'),'Cooldown expires');
 const p={x:0,z:0,heading:0},b={x:0,z:-3,heading:0},g=createEncounter();const s=createArenaSkills({player:p,boss:b,heal:n=>g.heal(n),damage:n=>{g.drain(0,n);return true;}});
 const advance=(n,ratio=.9,basic='idle')=>{for(let i=0;i<n;i++)s.tick(.05,ratio,basic);};
 g.drain(100);check(g.view().health===100,'No passive drain');g.drain(0,20);check(g.view().health===80,'Explicit effect retains vitality rules');
 check(s.use('dash',{x:1,z:0})&&!s.use('dash'),'Dash cooldown');advance(5);check(p.x>1&&!s.view().dashing,'Dash completes over game time');check(s.use('blink',{z:1})&&p.z>3,'Blink relocation');check(Math.hypot(p.x,p.z)<=10.3,'Arena bounds');
 check(s.use('barrier'),'Barrier ready');s.receive(10);check(g.view().health===80&&s.view().blockedFlash>0,'Barrier protection and feedback');check(s.use('heal')&&g.view().health===100,'Healing capped');
 const frozen=s.view().heroCooldowns;check(JSON.stringify(frozen)===JSON.stringify(s.view().heroCooldowns),'Cooldown snapshot frozen without ticks');
 check(!s.use('awakening'),'Awakening locked');for(let i=0;i<3;i++)s.reward({isCorrect:true,score:1});check(s.view().energy===100&&s.use('awakening'),'Study energy unlock');check(s.view().energy===0&&s.hitScale()>1&&s.playerPacing().move>1&&s.playerPacing().tempo>1,'Awakening effect');
 check(s.markGuardian('orb')&&!s.canGuardian('orb')&&s.canGuardian('smash'),'Guardian independent timers');
 s.setDifficulty('Legendary');check(s.view().difficulty==='Legendary'&&DIFFICULTIES.Legendary.cap===4,'Difficulty preset');check(s.motionPacing().pace>DIFFICULTIES.Normal.pace&&s.motionPacing().chain===4,'Shared motion pacing');
 advance(500,.3);check(s.view().phase===3,'Advanced phase');check(!Object.hasOwn(s.view().guardianCooldowns,'storm')&&s.view().effects.every(e=>e.kind!=='storm')&&s.view().specialWarning?.id!=='storm','Removed ground storm');check(s.view().summons.filter(f=>f.state!=='disperse').length<=4,'Summon cap');check(s.view().guardianCooldowns.summon>0||s.view().summons.length>0,'Summon scheduled');
 s.setDifficulty('Relaxed');check(s.view().summons.length<=1,'Reduced summon cap');const hp=g.view().health;s.receive(50);check(g.view().health===hp,'Relaxed effects disabled');
 s.resetTransient();check(!s.view().summons.length&&!s.view().effects.length&&!s.view().specialWarning,'Cleanup transient state');
 const protectedGame=createEncounter();for(let i=0;i<3;i++)protectedGame.hit(.5);check(protectedGame.view().phase==='question','Shield modifier does not block study question');check(!protectedGame.finishPerfect(),'Trusted eligibility retained');
 return {checks};
}
