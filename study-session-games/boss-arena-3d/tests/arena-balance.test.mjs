import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaSkills,DIFFICULTIES} from '../src/arena-skills.js';
import {createArenaMotion} from '../src/arena-motion.js';
import {createEncounter} from '../src/encounter-state.js';
import {renderSize,getVisualBudget} from '../src/arena-art.js';
test('long deterministic fantasy sessions remain bounded and preserve trusted eligibility in all presets',()=>{
 for(const difficulty of Object.keys(DIFFICULTIES)){
  const e=createEncounter(),player={x:0,z:3.8,heading:Math.PI},boss={x:0,z:-1.8,heading:0};
  const skills=createArenaSkills({player,boss,heal:n=>e.heal(n),damage:n=>{e.drain(0,n);return e.view().phase==='arena';}});skills.setDifficulty(difficulty);e.setRelaxed(difficulty==='Relaxed');
  let questions=0,recoveries=0;
  const motion=createArenaMotion({player,boss,onHit:()=>{e.hit(skills.hitScale());return e.view().phase==='arena';},onDamage:skills.receive,guardianReady:skills.canGuardian,guardianUsed:skills.markGuardian,getPacing:skills.motionPacing,getPlayerPacing:skills.playerPacing,getFamiliarTarget:skills.familiarTarget,onFamiliar:skills.dispelFamiliar});
  for(let i=0;i<4800;i++){
   const v=e.view();
   if(v.phase==='question'){questions++;assert.equal(e.outcome({isCorrect:true,score:1}),true);skills.reward({isCorrect:true,score:1});assert.equal(e.outcome({isCorrect:true,score:1}),false);e.advance();}
   if(v.phase==='recover'){recoveries++;motion.resetActions();skills.resetTransient();e.recover();}
   if(i%9===0)motion.attack();
   if(i%120===0)skills.use('barrier');
   if(i%180===0)skills.use('heal');
   if(i%20===0)skills.use('awakening');
   motion.step(.025,{x:0,z:0});
   if(e.view().phase==='arena')skills.tick(.025,e.view().guardian/e.view().maximum,motion.view().guardianAction.kind);
   const s=skills.view(),m=motion.view(),next=e.view();
   assert.ok([player.x,player.z,boss.x,boss.z,next.health,next.guardian].every(Number.isFinite));
   assert.ok(Math.hypot(player.x,player.z)<=10.30001&&Math.hypot(boss.x,boss.z)<=8.80001);
   assert.ok(s.summons.length<=4&&s.summons.filter(f=>f.state!=='disperse').length<=DIFFICULTIES[difficulty].cap);
   assert.ok(m.projectiles.length<=6&&s.effects.length<=12&&s.energy>=0&&s.energy<=100);
   assert.ok(next.guardian>=1&&!next.eligible&&next.phase!=='victory');
   if(difficulty==='Relaxed')assert.equal(next.health,100);
  }
  assert.ok(questions>0,difficulty+' must reach study questions');
  assert.equal(e.finishPerfect(),false);
  console.log(JSON.stringify({difficulty,simulatedSeconds:120,questions,recoveries}));
 }
});
test('all quality levels obey rendering pixel and particle budgets',()=>{
 for(const [w,h] of [[320,568],[390,844],[640,360],[844,390],[1920,1080],[3840,2160]])for(const dpr of [1,2,3])for(const quality of ['Low','Medium','High','Ultra']){
  const r=renderSize(w,h,dpr,quality);assert.ok(r.w>0&&r.h>0&&r.w*r.h<=2500000);assert.ok(getVisualBudget(quality).particles<=38);
 }
});
