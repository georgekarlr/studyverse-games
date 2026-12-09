import test from 'node:test';
import assert from 'node:assert/strict';
import {createFamiliars,FAMILIAR_TYPES} from '../src/arena-familiars.js';
import {createArenaMotion} from '../src/arena-motion.js';
import {createEncounter} from '../src/encounter-state.js';
test('bounded roster, different vitality, lifecycle and snapshot isolation',()=>{
 const player={x:0,z:0},boss={x:0,z:0};const f=createFamiliars({player,boss});f.spawn(20);assert.equal(f.count(),4);assert.deepEqual(f.view().slice(0,3).map(x=>x.kind),FAMILIAR_TYPES);assert.equal(new Set(f.view().slice(0,3).map(x=>x.maximum)).size,3);f.spawn(4);assert.equal(f.count(),4);
 for(let i=0;i<9;i++)f.tick(.05);const target=f.nearest(player);assert.ok(target);const before=f.view().find(x=>x.id===target.id);assert.equal(f.dispel(target.id,{x:10,z:10}),false);
 assert.equal(f.dispel(target.id,player),true);assert.equal(f.view().find(x=>x.id===target.id).health,before.health-1);
 for(let i=1;i<before.maximum;i++)assert.equal(f.dispel(target.id,player),true);assert.equal(f.count(),3);assert.equal(f.dispel(target.id,player),false);
 for(let i=0;i<10;i++)f.tick(.05);assert.ok(!f.view().some(x=>x.id===target.id));f.trim(1);assert.equal(f.count(),1);f.clear();assert.deepEqual(f.view(),[]);
});
test('local familiar interaction never advances trusted study charge',()=>{
 const player={x:0,z:0,heading:0},boss={x:0,z:7,heading:0},encounter=createEncounter();let local=0;
 const motion=createArenaMotion({player,boss,guardianReady:()=>false,getPacing:()=>({pace:0,rest:1}),getFamiliarTarget:()=>({id:1,x:1,z:0}),onFamiliar:()=>{local++;return true;},onHit:()=>encounter.hit(),onDamage:()=>true});
 motion.attack();for(let i=0;i<12;i++)motion.step(.05,{x:0,z:0});assert.equal(local,1);assert.equal(encounter.view().charge,0);assert.equal(encounter.view().eligible,false);
});
test('familiar clocks freeze without ticks and stop at recovery boundary',()=>{
 const player={x:0,z:0},boss={x:0,z:0};let pulses=0;const f=createFamiliars({player,boss,onPulse:()=>{pulses++;return false;}});f.spawn(1);
 const frozen=f.view();assert.deepEqual(f.view(),frozen);let ok=true;for(let i=0;i<500&&ok;i++)ok=f.tick(.05);assert.equal(ok,false);assert.equal(pulses,1);f.clear();assert.equal(f.count(),0);
});
