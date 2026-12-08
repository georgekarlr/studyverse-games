import test from 'node:test';
import assert from 'node:assert/strict';
import {createEncounter} from '../src/encounter-state.js';
import {sphere,pillar,ring,disc,transform,viewProjection} from '../src/math3d.js';
const correct={isCorrect:true,isCompletionOnly:false,score:1};
const wrong={isCorrect:false,isCompletionOnly:false,score:0};

test('exactly three successful events open a question; pending study freezes game vitality and duplicate outcomes do not apply',()=>{
  const g=createEncounter();
  g.hit();g.hit();
  assert.equal(g.view().phase,'arena');assert.equal(g.view().charge,2);
  g.hit();assert.equal(g.view().phase,'question');assert.equal(g.view().charge,0);
  assert.equal(g.hit(),false);
  const hp=g.view().health;g.drain(30,90);assert.equal(g.view().health,hp);
  assert.equal(g.outcome(wrong),true);assert.equal(g.view().guardian,169);
  assert.equal(g.outcome(correct),false);
  assert.equal(g.advance(),true);
});
test('guardian protection cannot be defeated before host eligibility',()=>{
  const g=createEncounter();
  for(let i=0;i<150;i++){g.hit();if(g.view().phase==='question'){g.outcome(correct);g.advance();}}
  assert.ok(g.view().guardian>=1);assert.equal(g.view().phase,'arena');
  assert.equal(g.finishPerfect(),false);
  g.configure({eligible:true,perfect:false});
  assert.equal(g.finishPerfect(),false);
  while(g.view().phase==='arena')g.hit();
  assert.equal(g.view().phase,'victory');
});
test('perfect finish requires trusted eligibility, recovery retains game progress, relaxed mode freezes drain',()=>{
  const g=createEncounter();g.configure({eligible:true,perfect:true});assert.equal(g.finishPerfect(),true);
  const other=createEncounter();other.hit();other.drain(0,100);assert.equal(other.view().phase,'recover');
  other.recover();assert.equal(other.view().health,100);assert.equal(other.view().charge,1);
  other.setRelaxed(true);other.drain(100,100);assert.equal(other.view().health,100);
});
test('generated meshes are finite and index valid; matrices have finite values',()=>{
  for(const build of [sphere,pillar,ring,disc]){const mesh=build();assert.equal(mesh.vertices.length%6,0);assert.ok(mesh.vertices.every(Number.isFinite));assert.ok(mesh.indices.every(i=>i<mesh.vertices.length/6));}
  const m=transform(2,3,4);assert.deepEqual([m[12],m[13],m[14]],[2,3,4]);
  assert.ok(viewProjection([0,5,10],[0,1,0],1).every(Number.isFinite));
});

test('no passive vitality loss and healing does not change study charge',()=>{const g=createEncounter();g.drain(999);assert.equal(g.view().health,100);g.drain(0,20);assert.equal(g.view().health,80);g.heal(10);assert.equal(g.view().health,90);g.hit(.5);assert.equal(g.view().charge,1);});
