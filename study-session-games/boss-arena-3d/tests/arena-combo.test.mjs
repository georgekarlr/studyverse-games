import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAYER_COMBO,playerCastPose} from '../src/arena-combo.js';
import {createArenaMotion} from '../src/arena-motion.js';
import {createEncounter} from '../src/encounter-state.js';
test('five distinct finite procedural poses with continuous endpoints and reduced motion',()=>{
 assert.equal(PLAYER_COMBO.length,5);
 const peaks=PLAYER_COMBO.map((s,i)=>{
  assert.ok(s.mark>0&&s.mark<s.duration);
  assert.deepEqual(playerCastPose(i,0),playerCastPose(i,1));
  for(const p of [-1,0,.2,.5,.9,1,NaN])assert.ok(Object.values(playerCastPose(i,p)).every(Number.isFinite));
  const peak=playerCastPose(i,s.mark/s.duration);assert.equal(peak.energy,1);
  assert.equal(playerCastPose(i,s.mark/s.duration,{reducedMotion:true}).lift,0);
  return JSON.stringify(peak);
 });
 assert.equal(new Set(peaks).size,5);
});
test('real encounter keeps the three-charge study boundary despite buffered five-stage animation',()=>{
 const encounter=createEncounter(),player={x:0,z:2.8,heading:0},boss={x:0,z:0,heading:0};let calls=0;
 const motion=createArenaMotion({player,boss,guardianReady:()=>false,onDamage:()=>true,onHit:()=>{calls++;encounter.hit();return encounter.view().phase==='arena';}});
 motion.attack();motion.attack();
 for(let i=0;i<100&&encounter.view().phase==='arena';i++){
  if(motion.view().combo===2&&!motion.view().comboQueued)motion.attack();
  motion.step(.025,{x:0,z:0});
 }
 assert.equal(calls,3);assert.equal(encounter.view().phase,'question');
 assert.equal(motion.view().swing,null);assert.equal(motion.view().comboQueued,false);
 assert.equal(encounter.view().eligible,false);assert.equal(encounter.finishPerfect(),false);
});
