import {readFile} from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
const text=await readFile(new URL('../source/yard.js',import.meta.url),'utf8');
const {makeYard,newRun,currentPairs,cargoAction,shipment,stepCrane,tickForklift}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
const fixture={left:[{id:'L1',label:'Term one'},{id:'L2',label:'Term two'}],right:[{id:'R1',label:'One'},{id:'R2',label:'Two'},{id:'R3',label:'Distractor'}]};
function setup(){const yard=makeYard(fixture,()=>.5);return {yard,run:newRun(yard)};}
function position(run,p){run.crane={x:p.x,y:p.y};}
test('dynamic bay counts, unique positions and no answer key required',()=>{const {yard}=setup();assert.equal(yard.cargo.length,2);assert.equal(yard.bays.length,3);assert.equal(new Set([...yard.cargo,...yard.bays].map(p=>p.x+','+p.y)).size,5);assert.throws(()=>makeYard({left:fixture.left,right:[]}));});
test('complete and only once; occupied bay cannot accept cargo; placed cargo can be corrected',()=>{const {yard,run}=setup();const [a,b]=yard.cargo,[x,y,z]=yard.bays;assert.equal(shipment(run),null);position(run,a);cargoAction(run);position(run,x);cargoAction(run);position(run,b);cargoAction(run);position(run,x);cargoAction(run);assert.equal(run.holding,b.id);position(run,y);cargoAction(run);position(run,x);cargoAction(run);position(run,z);cargoAction(run);assert.equal(currentPairs(run).length,2);assert.deepEqual(shipment(run),{kind:'matching_pairs',pairs:[{left:a.id,right:z.id},{left:b.id,right:y.id}]});assert.equal(shipment(run),null);});
test('collision is mechanical only; cargo resets and earlier pairs survive',()=>{const {yard,run}=setup();const [a,b]=yard.cargo;position(run,a);cargoAction(run);position(run,yard.bays[0]);cargoAction(run);position(run,b);cargoAction(run);position(run,{x:run.forkX-1,y:yard.lane});assert.equal(tickForklift(run),true);assert.equal(run.holding,null);assert.deepEqual(run.positions.get(b.id),{x:b.x,y:b.y});assert.equal(currentPairs(run).length,1);assert.equal(run.submitted,false);});
test('boundaries, blocks and release outside a bay are rejected',()=>{const {yard,run}=setup();position(run,{x:0,y:0});stepCrane(run,-1,0);assert.deepEqual(run.crane,{x:0,y:0});const block=yard.blocks[0];position(run,{x:block.x+1,y:block.y});stepCrane(run,-1,0);assert.equal(run.crane.x,block.x+1);position(run,yard.cargo[0]);cargoAction(run);position(run,{x:1,y:0});cargoAction(run);assert.notEqual(run.holding,null);});
test('larger items fit in generated world',()=>{const entries=n=>Array.from({length:n},(_,i)=>({id:String(i),label:String(i)}));const yard=makeYard({left:entries(35),right:entries(40)},()=>.4);assert.equal(yard.cargo.length,35);assert.equal(yard.bays.length,40);assert.ok([...yard.cargo,...yard.bays].every(p=>p.x<yard.width&&p.y<yard.height));});

test('continuous movement and braking align cargo inside bays',async()=>{const {advanceCrane,brakeCrane,withinBay,tickTraffic}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));const {yard,run}=setup();const initial=run.crane.y;for(let i=0;i<10;i++)advanceCrane(run,0,-1,.025);assert.ok(run.crane.y<initial);assert.notEqual(run.crane.y,Math.round(run.crane.y));brakeCrane(run);const stopped={...run.crane};advanceCrane(run,0,0,.05);assert.deepEqual(run.crane,stopped);position(run,yard.cargo[0]);cargoAction(run);const bay=yard.bays[0];position(run,{x:bay.x+.3,y:bay.y});cargoAction(run);assert.notEqual(run.holding,null);position(run,{x:bay.x+.1,y:bay.y});assert.ok(withinBay(run.crane,bay));cargoAction(run);assert.equal(currentPairs(run).length,1);const x=run.forkX;tickTraffic(run,.05);assert.notEqual(run.forkX,x);});

test('cover camera fills portrait, landscape and desktop viewport',async()=>{const {coverTile}=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));const {yard}=setup();for(const [w,h] of [[320,568],[390,844],[568,320],[1280,800],[1920,1080]]){const tile=coverTile(w,h,yard);assert.ok(tile*yard.width>=w&&tile*yard.height>=h);}});


test('presentation identifiers stay independent of academic terms and IDs',async()=>{
  const viewText=await readFile(new URL('../source/yard-view.js',import.meta.url),'utf8');
  const yardUrl='data:text/javascript;base64,'+Buffer.from(text).toString('base64');
  const {cargoCode,bayCode,cameraTile,yardState}=await import('data:text/javascript;base64,'+Buffer.from(viewText.replace("'./yard.js'",JSON.stringify(yardUrl))).toString('base64'));
  const {yard,run}=setup();
  assert.equal(cargoCode(yard.cargo[0]),'C1');assert.equal(bayCode(yard.bays[0]),'Bay1');
  assert.equal(yardState(run,null).ready,false);
  position(run,yard.cargo[0]);assert.equal(yardState(run,null).ready,true);cargoAction(run);
  position(run,yard.bays[0]);assert.equal(yardState(run,yard.bays[0].id).ready,true);cargoAction(run);
  assert.equal(yardState(run,null).pairs[0].left,yard.cargo[0].id);
  assert.equal(yardState(run,null).pairs[0].right,yard.bays[0].id);
  for(const [w,h] of [[320,300],[390,600],[844,240],[1920,1080]])assert.ok(cameraTile(w,h,yard)>=56&&cameraTile(w,h,yard)<=100);
  const main=await readFile(new URL('../source/main.js',import.meta.url),'utf8');assert.ok(main.includes("cargoCode(c)"));assert.ok(main.includes("bayCode(b)"));assert.ok(!main.includes("cc-label"));
});
