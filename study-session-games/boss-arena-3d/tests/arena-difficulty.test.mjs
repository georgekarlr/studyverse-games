import test from 'node:test';
import assert from 'node:assert/strict';
import {DIFFICULTIES,guardianPacing} from '../src/arena-difficulty.js';
test('difficulty presets have increasing motion pacing and bounded sequence lengths',()=>{
 const values=Object.values(DIFFICULTIES);
 for(let i=1;i<values.length;i++){assert.ok(values[i].pace>values[i-1].pace);assert.ok(values[i].orbSpeed>values[i-1].orbSpeed);assert.ok(values[i].chain>values[i-1].chain);}
 assert.equal(guardianPacing('Relaxed',3).pace,DIFFICULTIES.Relaxed.pace);
 assert.ok(guardianPacing('Legendary',3).pace>guardianPacing('Legendary',1).pace);
 assert.equal(guardianPacing('Normal',100).chain,2);
 assert.equal(guardianPacing('unknown',NaN).pace,DIFFICULTIES.Normal.pace);
 for(const d of Object.keys(DIFFICULTIES))for(const phase of [1,2,3]){
  const p=guardianPacing(d,phase);assert.ok(p.windup>=.55&&p.recovery>=.4&&p.rest>=.30&&p.chain<=4);
 }
});
