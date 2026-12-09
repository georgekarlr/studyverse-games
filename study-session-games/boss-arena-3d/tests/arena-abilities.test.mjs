import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaSkills,ABILITY_RULES} from '../src/arena-skills.js';
import {createArenaMotion} from '../src/arena-motion.js';
test('Aegis and Ascension use simulation time, distinct cooldowns and bounded effects',()=>{
 const player={x:0,z:0,heading:0},boss={x:0,z:7};let loss=0,healed=0;
 const s=createArenaSkills({player,boss,damage:n=>{loss+=n;return true;},heal:n=>healed+=n});
 assert.equal(s.use('awakening'),false);assert.equal(s.use('barrier'),true);s.receive(10);assert.equal(loss,0);assert.ok(s.view().blockedFlash>0);
 const before=s.view();assert.deepEqual(s.view(),before);for(let i=0;i<62;i++)s.tick(.05,1,'orb_warning');s.receive(10);assert.equal(loss,10);assert.equal(s.view().blockedFlash,0);
 for(let i=0;i<3;i++)s.reward({isCorrect:true,score:1});assert.equal(s.use('awakening'),true);assert.equal(healed,ABILITY_RULES.awakenHeal);assert.equal(s.view().energy,0);assert.equal(s.view().barrier,3);assert.equal(s.hitScale(),1.5);assert.equal(s.playerPacing().move,1.15);assert.equal(s.playerPacing().tempo,1.2);assert.equal(s.use('awakening'),false);
 for(let i=0;i<122;i++)s.tick(.05,1,'orb_warning');assert.equal(s.view().awaken,0);assert.equal(s.hitScale(),1);assert.deepEqual(s.playerPacing(),{move:1,tempo:1});assert.ok(s.view().heroCooldowns.awakening>0);
 s.resetTransient();assert.equal(s.view().barrier,0);assert.equal(s.view().blockedFlash,0);
});
test('local movement uses bounded Ascension multiplier',()=>{
 const player={x:0,z:0,heading:0},boss={x:0,z:7,heading:0};
 const m=createArenaMotion({player,boss,onHit:()=>true,onDamage:()=>true,guardianReady:()=>false,getPlayerPacing:()=>({move:1.15,tempo:1.2})});
 m.step(.05,{x:1,z:0});assert.ok(Math.abs(player.x-.2875)<1e-8);
});
