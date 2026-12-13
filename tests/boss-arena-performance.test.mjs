import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createGpuPerformance} from '../study-session-games/boss-arena-3d/src/arena-gpu-performance.js';
import {createArenaViewport} from '../study-session-games/boss-arena-3d/src/arena-viewport.js';
import {guardianPacing} from '../study-session-games/boss-arena-3d/src/arena-difficulty.js';
import {createArenaFixedClock} from '../study-session-games/boss-arena-3d/src/arena-fixed-clock.js';
import {createFramePacing} from '../study-session-games/boss-arena-3d/src/arena-frame-pacing.js';
import {createArenaPresentationClock} from '../study-session-games/boss-arena-3d/src/arena-presentation-clock.js';
import {createFrameTelemetry} from '../study-session-games/boss-arena-3d/src/arena-frame-telemetry.js';
import {joystickResponse} from '../study-session-games/boss-arena-3d/src/arena-input-response.js';
import {cameraRelativeMovement} from '../study-session-games/boss-arena-3d/src/arena-camera.js';
import {beginMatrixFrame,endMatrixFrame,transform,multiply} from '../study-session-games/boss-arena-3d/src/math3d.js';
import {createFrustum} from '../study-session-games/boss-arena-3d/src/arena-visibility.js';
import {createEncounter} from '../study-session-games/boss-arena-3d/src/encounter-state.js';
import {getVisualBudget,renderSize} from '../study-session-games/boss-arena-3d/src/arena-art.js';
import {createArenaMotion} from '../study-session-games/boss-arena-3d/src/arena-motion.js';
import {createArenaEnvironment} from '../study-session-games/boss-arena-3d/src/arena-environment.js';
import {ANIMATION_DATA} from '../study-session-games/boss-arena-3d/src/arena-animation-data.js';
import {createPoseClip} from '../study-session-games/boss-arena-3d/src/arena-pose-clip.js';
import {playerCastPose,PLAYER_COMBO} from '../study-session-games/boss-arena-3d/src/arena-combo.js';
import {BASE_NAMES,DETAIL_NAMES,decodeMeshLibrary} from '../study-session-games/boss-arena-3d/src/arena-mesh-library.js';
import {consolidateMeshes,generatedScene,generatedAnimation,hudSvg,generatedRigidLocal,gridLayer} from '../tools/boss-arena-presentation-authoring.mjs';
const game=new URL('../study-session-games/boss-arena-3d/',import.meta.url);
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const bytes=async path=>{const b=await readFile(new URL(path,game));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
test('fixed simulation recovers short stalls, bounds debt and resets on pause',()=>{const c=createArenaFixedClock();let n=0;const tick=()=>n++;c.advance(.2,true,tick);assert.equal(n,6);near(c.discarded(),0);near(c.debt(),.1);c.advance(1/60,true,tick);assert.equal(n,12);c.advance(1/60,true,tick);assert.equal(n,14);near(c.debt(),0);c.advance(.5,true,tick);near(c.discarded(),.25);near(c.debt(),.15);assert.equal(c.steps(),6);c.advance(1,false,tick);assert.equal(c.alpha(),0);assert.equal(c.debt(),0);assert.equal(c.steps(),0);});
test('display cadence at 60, 90, 120 Hz',()=>{for(const [hz,expected] of [[60,60],[90,90],[120,120]]){const p=createFramePacing();let count=0;for(let i=0;i<hz*3;i++)if(p.shouldRender(i*1000/hz,{active:true})&&i>=hz)count++;near(count/2,expected,1.1);}});
test('render interpolation never mutates actors and snaps blink',()=>{const p={x:0,z:0,heading:3.1},b={x:0,z:2,heading:0},c=createArenaPresentationClock(p,b);c.begin();p.x=.1;p.heading=-3.1;c.end(1/60);near(c.sample(.5).player.x,.05);assert.ok(Math.abs(c.sample(.5).player.heading)>3);assert.equal(p.x,.1);c.begin();b.x=4;c.end(2/60);assert.equal(c.sample(.25).boss.x,4);c.snap(2/60);assert.equal(c.sample(0).player.x,.1);});
test('joystick dead zone, full input and camera-relative normalization',()=>{near(joystickResponse(2,0,100,100).x,0);near(joystickResponse(34,0,100,100).x,1);near(joystickResponse(17,0,100,100).x,(.5-.09)/.91);const d=joystickResponse(40,40,100,100);near(Math.hypot(d.x,d.z),1);const m=cameraRelativeMovement(1,0,Math.PI/2);near(m.x,0);near(m.z,-1);});
test('maximum ordinary walking speed preserved',()=>{const player={x:0,z:0,heading:0},boss={x:0,z:-8,heading:0},m=createArenaMotion({player,boss,onHit:()=>true,onDamage:()=>true,guardianReady:()=>false});for(let i=0;i<60;i++)m.step(1/60,{x:1,z:0});const x=player.x;for(let i=0;i<30;i++)m.step(1/60,{x:1,z:0});near(player.x-x,2.5);});
test('matrix pool reuse and affine multiplication',()=>{beginMatrixFrame();let a;try{a=transform(1,2,3);const b=transform(4,5,6),m=multiply(a,b);assert.deepEqual(Array.from(m.slice(12)),[5,7,9,1]);}finally{endMatrixFrame();}beginMatrixFrame();try{assert.equal(transform(3,4,5),a);}finally{endMatrixFrame();}});
test('conservative sphere visibility',()=>{const f=createFrustum();f.update(transform(0,0,0));assert.equal(f.visibleSphere(0,0,0,.1),true);assert.equal(f.visibleSphere(2,0,0,.1),false);assert.equal(f.visibleSphere(1.1,0,0,.2),true);});
test('telemetry captures spike and discarded time',()=>{const t=createFrameTelemetry();for(let i=0;i<19;i++)t.record(16.7,3,0);t.record(200,12,100);const v=t.view();assert.equal(v.max,200);assert.equal(v.dropped,100);assert.equal(v.worstCpu,12);assert.equal(v.frames,20);});
test('fixed graphics ignore legacy settings and performance scale',()=>{const e=createEncounter();assert.equal(e.setQuality,undefined);assert.deepEqual(getVisualBudget(),{detail:1,particles:8,scale:.75,pixels:1200000,materialStrength:0,lighting:1});assert.equal(getVisualBudget('Medium'),getVisualBudget('Ultra'));assert.deepEqual(renderSize(800,600,1,'High',1),{w:600,h:450});assert.deepEqual(renderSize(1000,800,1,'Medium',.65),renderSize(1000,800,1,'Ultra',1));});
test('offline scene, packed clips and HUD are reproducible',async()=>{assert.equal(await readFile(new URL('src/arena-scene-data.js',game),'utf8'),generatedScene());assert.equal(await readFile(new URL('src/arena-animation-data.js',game),'utf8'),generatedAnimation());assert.equal(await readFile(new URL('assets/celestial-hud.svg',game),'utf8'),hudSvg());const s=createArenaEnvironment();assert.equal(s.length,20);assert.equal(new Set(s.filter(c=>c.obstruction).map(c=>c.obstruction)).size,0);});
test('valid GLBs and consolidated geometry exactly match offline authoring',async()=>{const base=decodeMeshLibrary(await bytes('assets/celestial-base.glb'),BASE_NAMES),high=decodeMeshLibrary(await bytes('assets/celestial-rigid-detail.glb'),DETAIL_NAMES);assert.equal(Object.keys(base).length,29);assert.equal(Object.keys(high).length,7);for(const [name,m] of Object.entries(consolidateMeshes(base))){assert.deepEqual(base[name].vertices,m.vertices);assert.deepEqual(base[name].indices,m.indices);}});
test('packed cast track retains the original interpolation and combo rules',()=>{assert.equal(PLAYER_COMBO.length,5);const keys=ANIMATION_DATA.comboKeys;for(const [i,clip] of ANIMATION_DATA.combo.entries()){const frames=clip.times.map((at,j)=>({at,value:Object.fromEntries(keys.map((k,l)=>[k,clip.values[j*keys.length+l]]))})),old=createPoseClip(keys,frames);for(let j=0;j<=100;j++){const a=old.sample(j/100),b=playerCastPose(i,j/100);for(const k of keys)near(a[k],b[k]);}}});

test('active display never skips a callback after a stall; idle is throttled',()=>{const p=createFramePacing();let now=0;for(let i=0;i<50;i++)assert.equal(p.shouldRender(now+=1000/120,{active:true}),true);assert.equal(p.shouldRender(now+=130,{active:true}),true);for(let i=0;i<20;i++)assert.equal(p.shouldRender(now+=1000/120,{active:true}),true);assert.equal(p.shouldRender(now+=1,{active:false}),true);assert.equal(p.shouldRender(now+=10,{active:false}),false);assert.equal(p.shouldRender(now+=125,{active:false}),true);});
test('default GPU diagnostics never query driver; opt-in reuses queries and disables cleanly',()=>{let created=0,deleted=0,read=0,extension=0;const gl={getExtension(){extension++;return {GPU_DISJOINT_EXT:1,TIME_ELAPSED_EXT:2}},getParameter(){read++;return false},createQuery(){created++;return {}},deleteQuery(){deleted++},beginQuery(){},endQuery(){},QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,getQueryParameter(q,k){read++;return k===3?true:5000000}};const p=createGpuPerformance(gl);for(let i=0;i<120;i++){p.begin();p.draw(3);p.end({});}assert.equal(created,0);assert.equal(read,0);assert.equal(extension,0);assert.equal(p.view().gpuMs,null);p.setEnabled(true);for(let i=0;i<120;i++){p.begin();p.end({});}assert.equal(created,1);assert.ok(read>0);assert.equal(p.view().gpuMs,5);p.setEnabled(false);assert.equal(deleted,1);const old=read;for(let i=0;i<30;i++){p.begin();p.end({});}assert.equal(read,old);assert.equal(p.view().gpuMs,null);});
test('viewport reads layout only after invalidation, supports DPR changes and disposes',()=>{let reads=0,cb,disconnected=false,handler;const canvas={get clientWidth(){reads++;return 320},get clientHeight(){reads++;return 640}},win={devicePixelRatio:2,addEventListener(n,f){handler=f},removeEventListener(n,f){assert.equal(f,handler)}};class Observer{constructor(fn){cb=fn}observe(e){assert.equal(e,canvas)}disconnect(){disconnected=true}}const v=createArenaViewport(canvas,{Observer,win});assert.equal(v.read().width,320);for(let i=0;i<50;i++)v.read();assert.equal(reads,2);win.devicePixelRatio=1;assert.equal(v.read().dpr,1);cb();v.read();assert.equal(reads,4);v.dispose();assert.equal(disconnected,true);});
test('telemetry separates frame, simulation, HUD, callback and backlog measurements',()=>{const t=createFrameTelemetry();t.record(80,4,1,8,2,65,35);const v=t.view();assert.equal(v.worstCpu,4);assert.equal(v.worstSimulation,8);assert.equal(v.worstHud,2);assert.equal(v.worstCallback,65);assert.equal(v.maxDebt,35);assert.equal(v.longFrames,1);t.reset();assert.equal(t.view(),null);});
test('guardian difficulty pacing is immutable and reused',()=>{const a=guardianPacing('Hard',2),b=guardianPacing('Hard',2);assert.equal(a,b);assert.ok(Object.isFrozen(a));assert.notEqual(a,guardianPacing('Hard',3));});
test('game has no audio source, audio runtime or sound settings',async()=>{const files=await readdir(new URL('src/',game));assert.ok(!files.some(n=>/audio/i.test(n)));for(const name of files.filter(n=>n.endsWith('.js'))){const source=await readFile(new URL('src/'+name,game),'utf8');assert.ok(!/AudioContext|createArenaAudio|audio[.]cue|Mute sound|Ambient sound|Sound volume|new Audio[(]/.test(source),name+' still contains audio runtime');}});

test('gait interpolation follows actor movement and wraps phase',()=>{const p={x:0,z:0,heading:0},b={x:0,z:2,heading:0},clock=createArenaPresentationClock(p,b);clock.snap(0,{moving:.2,bossMoving:.4,heroGaitPhase:.98,gaitPhase:.2});clock.begin();p.x=.1;clock.end(1/60,{moving:.8,bossMoving:.6,heroGaitPhase:.02,gaitPhase:.3});const v=clock.sample(.5);near(v.player.x,.05);near(v.moving,.5);near(Math.min(v.heroGaitPhase,1-v.heroGaitPhase),0);near(v.gaitPhase,.25);});
test('offline gait table approximates original authored curve',async()=>{const {sampleGait,sampleWalk}=await import('../study-session-games/boss-arena-3d/src/arena-rig.js');for(let i=0;i<1000;i++){const p=i/1000,a=sampleGait(p),b=sampleWalk(p);near(a[0],b.hip,.0005);near(a[1],b.knee,.0007);near(a[2],b.elbow,.0005);}});
test('shield cues use only packaged opaque arc geometry',async()=>{const {renderShieldVisuals}=await import('../study-session-games/boss-arena-3d/src/arena-shield-visuals.js');const calls=[];renderShieldVisuals({player:{x:0,z:0},boss:{x:1,z:2},guardianAegis:{active:true,flash:0},showGuardian:true,barrier:1,blockedFlash:0,t:0,reducedMotion:true,draw:(...x)=>calls.push(x),transform});assert.equal(calls.length,4);assert.ok(calls.every(c=>c[0]==='energyArc'&&c.length===5));assert.deepEqual(calls.map(c=>c[2]),['violet','violet','cyan','cyan']);});

test('baked rigid transforms and floor grid regenerate exactly',async()=>{assert.equal(await readFile(new URL('src/arena-rigid-local-data.js',game),'utf8'),generatedRigidLocal());const {RIGID_LOCAL_ROWS}=await import('../study-session-games/boss-arena-3d/src/arena-rigid-local-data.js');assert.equal(RIGID_LOCAL_ROWS.length,124);assert.ok(RIGID_LOCAL_ROWS.every(m=>m.length===16&&m.every(Number.isFinite)&&m[15]===1));assert.deepEqual(RIGID_LOCAL_ROWS[50],[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);const map=new Uint8Array(await bytes('assets/celestial-material-array.bin'));assert.equal(map.length,256*256*5);assert.deepEqual(map.slice(256*256*4),gridLayer());});
test('closed mesh winding validated; open geometry remains two-sided',async()=>{const {meshWinding,positiveOrientation}=await import('../study-session-games/boss-arena-3d/src/arena-mesh-winding.js'),base=decodeMeshLibrary(await bytes('assets/celestial-base.glb'),BASE_NAMES);assert.equal(meshWinding('ball',base.ball),-1);assert.equal(meshWinding('helmet',base.helmet),1);assert.equal(meshWinding('floor',base.floor),0);assert.equal(meshWinding('energyArc',base.energyArc),0);assert.equal(meshWinding('heroHeadTrim',base.heroHeadTrim),-1);assert.equal(positiveOrientation(transform(0,0,0,-1,1,1)),false);});
test('dynamic revision swaps scratch ownership without copying or aliasing',async()=>{const {createBatchRevision}=await import('../study-session-games/boss-arena-3d/src/arena-upload-cache.js'),r=createBatchRevision(),a=new Float32Array(100);let scratch=r.exchange(a,4);assert.notEqual(scratch,a);assert.equal(r.exchange(scratch,4),scratch);scratch[40]=1;const next=r.exchange(scratch,4);assert.equal(next,a);assert.equal(r.revision(),2);next.set(scratch);assert.equal(r.exchange(next,4),next);assert.notEqual(r.exchange(next,2),next);assert.equal(r.revision(),3);});
test('cached camera matrix matches known reference projection',async()=>{const {viewProjection}=await import('../study-session-games/boss-arena-3d/src/math3d.js');const v=viewProjection([0,0,5],[0,0,0],1);near(v[0],Math.sqrt(3));near(v[5],Math.sqrt(3));near(v[11],-1);near(v[15],5);});

test('settings transaction batches edits and prepares exactly once before resuming',async()=>{
 const {createSettingsTransition}=await import('../study-session-games/boss-arena-3d/src/arena-settings-transition.js'),s=createSettingsTransition(),calls=[];
 s.begin({quality:'High',gpuTiming:false,detailedHud:false});s.edit({quality:'Ultra'});s.edit({quality:'Medium',detailedHud:true});s.edit({gpuTiming:true});s.edit({gpuTiming:false});
 const hooks={ready:true,apply:(v,k)=>calls.push(['apply',v,k]),prepare:()=>calls.push(['prepare']),finish:()=>calls.push(['finish'])};
 s.advance(hooks);assert.deepEqual(calls,[]);assert.equal(s.request(),true);assert.equal(s.request(),false);assert.equal(s.edit({quality:'High'}),false);
 s.advance({...hooks,ready:false});assert.deepEqual(calls,[]);s.advance(hooks);assert.deepEqual(calls,[['apply',{quality:'Medium',gpuTiming:false,detailedHud:true},['quality','detailedHud']]]);s.advance(hooks);assert.equal(s.phase(),'settle');s.advance(hooks);assert.equal(s.phase(),'finish');s.advance(hooks);assert.deepEqual(calls.map(x=>x[0]),['apply','prepare','finish']);assert.equal(s.phase(),'closed');
});
test('settings preparation restarts after a graphics interruption and cancels safely',async()=>{
 const {createSettingsTransition}=await import('../study-session-games/boss-arena-3d/src/arena-settings-transition.js'),s=createSettingsTransition(),calls=[];const h={ready:true,apply:()=>calls.push('apply'),prepare:()=>calls.push('prepare'),finish:()=>calls.push('finish')};
 s.begin({quality:'High'});s.request();s.advance(h);s.advance(h);s.invalidatePreparation();assert.equal(s.phase(),'prepare');s.advance({...h,ready:false});s.advance(h);s.advance(h);s.advance(h);assert.deepEqual(calls,['apply','prepare','prepare','finish']);
 s.begin({quality:'High'});s.edit({quality:'Medium'});s.cancel();s.advance(h);assert.equal(s.phase(),'closed');assert.equal(s.view(),null);
});
test('controller draft clamps preferences without writing live DOM',async()=>{
 const {createControlSettings,createControlDraft}=await import('../study-session-games/boss-arena-3d/src/arena-control-settings.js');let writes=0;
 const root={style:{setProperty(){writes++;}},classList:{toggle(){writes++;}}};const applied=createControlSettings(root),before=writes,draft=createControlDraft(applied.view());
 draft.set({size:120,sensitivity:200});draft.set({opacity:75});assert.equal(writes,before);assert.equal(applied.view().size,100);assert.equal(draft.view().sensitivity,140);applied.set(draft.view());assert.ok(writes>before);assert.equal(applied.view().size,120);const after=writes;applied.set(draft.view());assert.equal(writes,after);
});
test('fixed render resolution respects hardware caps',()=>{const size=renderSize(4000,3000,2,'Ultra',.65,{width:1024,height:1024});assert.ok(size.w*size.h<=1200000&&size.w<=1024&&size.h<=1024);});

test('visibility cache invalidates every exact input change and sphere bound agrees',async()=>{const {createRenderKey,transformedSphereRadius}=await import('../study-session-games/boss-arena-3d/src/arena-render-cache.js'),key=createRenderKey(3);assert.equal(key.matches(1,2,3),false);assert.equal(key.matches(1,2,3),true);assert.equal(key.matches(1,2,3.0001),false);key.reset();assert.equal(key.matches(1,2,3.0001),false);const m=transform(2,3,4,1,2,3,.3,.5,.8);near(transformedSphereRadius(m,2),2*Math.hypot(m[0],m[1],m[2],m[4],m[5],m[6],m[8],m[9],m[10]),1e-6);});
test('rolling renderer stage metrics retain worst separate costs',()=>{const t=createFrameTelemetry();t.record(16,4,0,1,1,16,0,{visibilityMs:.25,assemblyMs:2,submissionMs:1});t.record(33,8,0,1,1,33,0,{visibilityMs:.5,assemblyMs:1,submissionMs:4});const v=t.view();near(v.worstVisibility,.5);near(v.worstAssembly,2);near(v.worstSubmission,4);});

test('fixed diagonal affine path matches the original matrix product',async()=>{const {multiplyFixed}=await import('../study-session-games/boss-arena-3d/src/math3d.js'),{RIGID_LOCAL_ROWS}=await import('../study-session-games/boss-arena-3d/src/arena-rigid-local-data.js');const parent=transform(1,2,3,1.2,.8,1.1,.45,-.2,.1);for(const row of RIGID_LOCAL_ROWS){const local=new Float32Array(row),diag=local[1]===0&&local[2]===0&&local[4]===0&&local[6]===0&&local[8]===0&&local[9]===0;const actual=multiplyFixed(parent,local,diag),expected=multiply(parent,local);for(let i=0;i<16;i++)near(actual[i],expected[i],1e-6);}});

test('transparent shield uses a texture-free GLB and separate validated R8 mask',async()=>{
 const {buildShieldGlb,buildShieldMask}=await import('../tools/boss-arena-shield-authoring.mjs'),{decodeShieldAsset}=await import('../study-session-games/boss-arena-3d/src/arena-shield-asset.js');
 const buffer=await bytes('assets/celestial-shield.glb'),mask=await bytes('assets/celestial-shield-mask.bin'),shell=decodeShieldAsset(buffer,mask);
 assert.deepEqual(new Uint8Array(buffer),buildShieldGlb());assert.deepEqual(new Uint8Array(mask),buildShieldMask());assert.equal(shell.indices.length/3,240);assert.equal(shell.vertices.length/8,152);assert.equal(shell.mask.length,256*256);
 const h=new DataView(buffer),j=h.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,j)));
 // Session host's conservative GLB import subset has no embedded image or texture references.
 for(const k of ['images','textures','samplers','extensions','extensionsUsed','extensionsRequired'])assert.equal(doc[k],undefined);
 assert.equal(doc.bufferViews.length,2);assert.equal(doc.materials[0].pbrMetallicRoughness.baseColorTexture,undefined);
 assert.ok(shell.mask.some(x=>x===0)&&shell.mask.some(x=>x>=64));
 const corrupt=buffer.slice(0);new DataView(corrupt).setUint16(28+j+doc.bufferViews[1].byteOffset,65535,true);assert.throws(()=>decodeShieldAsset(corrupt,mask));assert.throws(()=>decodeShieldAsset(buffer.slice(0,32),mask));
 const invalidMask=mask.slice(0);new Uint8Array(invalidMask)[0]=255;assert.throws(()=>decodeShieldAsset(buffer,invalidMask));assert.throws(()=>decodeShieldAsset(buffer,mask.slice(0,32)));assert.throws(()=>decodeShieldAsset(buffer));
});
test('shield plan reuses one shell per protected actor, sorts, and falls back conservatively',async()=>{
 const {createShieldPlan}=await import('../study-session-games/boss-arena-3d/src/arena-shield-visuals.js'),s=createShieldPlan(),p={player:{x:0,z:3.8},boss:{x:0,z:-1.8},guardianAegis:{active:true,flash:.5},barrier:1,blockedFlash:0,showGuardian:true,t:1,reducedMotion:false,quality:'High',available:true,eye:[0,6,12],width:360,height:640};
 let v=s.select(p);assert.equal(v.shells.length,2);assert.equal(v.arcs.length,0);assert.equal(v.shells[0].color,'violet');assert.equal(v.shells[1].color,'cyan');assert.ok(v.shells[0].distance>=v.shells[1].distance);
 assert.equal(s.select({...p,quality:'Ultra'}).shells.length,2);
 for(const q of [{quality:'Medium'},{available:false},{resolutionScale:.65}]){v=s.select({...p,...q});assert.equal(v.shells.length,0);assert.equal(v.arcs.length,2);}
 v=s.select({...p,eye:[0,1.27,3.8]});assert.ok(v.arcs.some(x=>x.color==='cyan'));
 v=s.select({...p,showGuardian:false,barrier:0});assert.equal(v.shells.length+v.arcs.length,0);
});

test('all eight composed assets regenerate byte-for-byte and obey bounded geometry and palette layouts',async()=>{
 const {buildCompositeAssets}=await import('../tools/boss-arena-composite-authoring.mjs');
 const {COMPOSITE_FILES,COMPOSITE_STRIDE,MAX_COMPOSITE_PARTS,decodeCompositeAsset}=await import('../study-session-games/boss-arena-3d/src/arena-composite-format.js');
 const base=decodeMeshLibrary(await bytes('assets/celestial-base.glb'),BASE_NAMES),high=decodeMeshLibrary(await bytes('assets/celestial-rigid-detail.glb'),DETAIL_NAMES);
 const generated=buildCompositeAssets({...base,...Object.fromEntries(Object.entries(high).map(([k,v])=>['high_'+k,v]))});
 const expected={hero:8,guardian:12,crystal:4,astral:4,stone:4,solar:4,environment:0,effects:14};let total=0;
 for(const [kind,name] of Object.entries(COMPOSITE_FILES)){
  const b=await bytes('assets/'+name),a=decodeCompositeAsset(b,kind);total+=b.byteLength;
  assert.deepEqual(new Uint8Array(b),generated[name],kind+' authoring mismatch');
  assert.equal(Object.keys(a.variants).length,expected[kind]);assert.equal(a.vertices.length%COMPOSITE_STRIDE,0);assert.ok(a.indices instanceof Uint16Array);
  for(const v of Object.values(a.variants))assert.ok(v.shapes.length<=MAX_COMPOSITE_PARTS&&v.slots.length===v.shapes.length);
  const broken=b.slice(0);new DataView(broken).setUint32(4,99,true);assert.throws(()=>decodeCompositeAsset(broken,kind));
 }
 assert.ok(total<5*1024*1024,'bounded composed package size');
});
test('composed environment preserves all authored visibility groups and both detail tiers',async()=>{
 const {groupArenaEnvironment}=await import('../study-session-games/boss-arena-3d/src/arena-environment.js'),{COMPOSITE_FILES,decodeCompositeAsset,COMPOSITE_FLOATS}=await import('../study-session-games/boss-arena-3d/src/arena-composite-format.js');
 const groups=groupArenaEnvironment(),a=decodeCompositeAsset(await bytes('assets/'+COMPOSITE_FILES.environment),'environment');
 assert.equal(a.groupCount,groups.length);assert.equal(groups.flatMap(g=>g.props).length,20);assert.equal(a.chunks.length,1);assert.equal(a.chunks.reduce((sum,ch)=>sum+ch.rows.length/COMPOSITE_FLOATS,0),20);
 const base=decodeMeshLibrary(await bytes('assets/celestial-base.glb'),BASE_NAMES);
 for(const ch of a.chunks)for(const g of ch.groups)for(const tier of [1,2]){
  const expected=groups[g.id].props.filter(p=>p.detail<=tier).reduce((n,p)=>n+base[p.shape].indices.length,0);assert.equal(g[tier]?.count||0,expected);
 }
});
test('composed fixed part vertices retain original joint-space positions within encoding precision',async()=>{
 const {COMPOSITE_FILES,decodeCompositeAsset,COMPOSITE_STRIDE}=await import('../study-session-games/boss-arena-3d/src/arena-composite-format.js'),{RIGID_LOCAL_ROWS}=await import('../study-session-games/boss-arena-3d/src/arena-rigid-local-data.js');
 const base=decodeMeshLibrary(await bytes('assets/celestial-base.glb'),BASE_NAMES),a=decodeCompositeAsset(await bytes('assets/'+COMPOSITE_FILES.hero),'hero'),v=a.variants['base:2:0'],source=base[v.shapes[0]],m=RIGID_LOCAL_ROWS[v.locals[0]],idx=a.indices[v.offset],j=source.indices[0]*6,dv=new DataView(a.vertices.buffer,a.vertices.byteOffset,a.vertices.byteLength);
 for(let k=0;k<3;k++){const expected=m[k]*source.vertices[j]+m[k+4]*source.vertices[j+1]+m[k+8]*source.vertices[j+2]+m[k+12],actual=dv.getInt16(idx*COMPOSITE_STRIDE+k*2,true)/32767*8;near(actual,expected,.00013);}
});

test('composite shader palette interpolation survives host named-import lowering',async()=>{
 const source=await readFile(new URL('src/arena-composite-renderer.js',game),'utf8');
 // Minimal reproduction of the host's current named import lowering:
 // references outside a template are property reads; template text is preserved.
 const names=Object.create(null);
 const prefix=source.slice(0,source.indexOf('function fixedMatrix'))
  .replace(/^import\s*\{([^}]+)\}\s*from\s*['"][^'"]+['"];\s*/gm,(_,list)=>{for(const n of list.split(','))names[n.trim()]='dep.'+n.trim();return '';})
  .replace(/`(?:\\[\s\S]|[^`\\])*`|\b[A-Za-z_$][\w$]*\b/g,m=>m.startsWith('`')?m:names[m]||m);
 const {MAX_COMPOSITE_PARTS,COMPOSITE_FLOATS}=await import('../study-session-games/boss-arena-3d/src/arena-composite-format.js');
 const result=new Function('dep',prefix+'\nreturn {vertex:VERTEX,bytes:BLOCK_BYTES};')({MAX_COMPOSITE_PARTS,COMPOSITE_FLOATS,RIGID_LOCAL_ROWS:[]});
 assert.ok(result.vertex.includes('vec4 rows['+(MAX_COMPOSITE_PARTS*5)+']'));
 assert.equal(result.bytes,MAX_COMPOSITE_PARTS*COMPOSITE_FLOATS*4);
});

test('action telemetry retains overlapping groups beyond the recent frame ring and resets',async()=>{
 const {createFrameTelemetry,frameActionMask}=await import('../study-session-games/boss-arena-3d/src/arena-frame-telemetry.js');
 const t=createFrameTelemetry(),mask=frameActionMask({guardianAction:{kind:'blink_travel'}},{summons:[{state:'appear'}],phaseTransition:.5});
 t.record(64,8,0,2,0,64,20,{assemblyMs:4,submissionMs:3,draws:18,uploadBytes:1024,instanceGrowth:1},mask);
 for(let i=0;i<620;i++)t.record(16,1,0);
 const a=t.actions();assert.equal(a.find(v=>v.label==='Blink').worst,64);assert.equal(a.find(v=>v.label==='Summon / convergence').longFrames,1);assert.equal(a.find(v=>v.label==='Familiar active').growth,1);assert.equal(t.view().max,16);t.reset();assert.deepEqual(t.actions(),[]);
});
test('CPU budget defers fixed-step catch-up without changing step size or discarding ordinary debt',()=>{
 const c=createArenaFixedClock();let total=0;c.advance(.1,true,dt=>{total+=dt;},()=>false);assert.equal(c.steps(),2);near(c.debt(),4/60);near(c.discarded(),0);c.advance(0,true,dt=>{total+=dt;});assert.equal(c.steps(),4);near(total,.1);near(c.debt(),0);
});
test('preallocated matrix and batch scratch remain reusable',async()=>{
 const {warmMatrixPool,matrixFrameGrowth}=await import('../study-session-games/boss-arena-3d/src/math3d.js');
 const {createBatchRevision}=await import('../study-session-games/boss-arena-3d/src/arena-upload-cache.js');
 warmMatrixPool();beginMatrixFrame();for(let i=0;i<2048;i++)transform(i,0,0);assert.equal(matrixFrameGrowth(),0);endMatrixFrame();
 const r=createBatchRevision(18,64),a=new Float32Array(64*18),b=r.exchange(a,1);assert.notEqual(a,b);b[0]=1;assert.equal(r.exchange(b,1),a);
});

test('seven embedded animation libraries match offline authoring and source poses',async()=>{
 const {COMPOSITE_FILES,decodeCompositeAsset}=await import('../study-session-games/boss-arena-3d/src/arena-composite-format.js');
 const {buildMotionLibrary}=await import('../tools/boss-arena-motion-authoring.mjs');
 const {decodeMotionLibrary,sampleMotionTrack}=await import('../study-session-games/boss-arena-3d/src/arena-motion-assets.js');
 const {guardianPoseTarget,createPoseBlend}=await import('../study-session-games/boss-arena-3d/src/arena-art.js');
 const {playerCastPose}=await import('../study-session-games/boss-arena-3d/src/arena-combo.js');
 const {ANIMATION_DATA}=await import('../study-session-games/boss-arena-3d/src/arena-animation-data.js');
 const libraries={},scratch=new Float32Array(12);
 for(const [kind,name] of Object.entries(COMPOSITE_FILES)){
  const raw=await bytes('assets/'+name),asset=decodeCompositeAsset(raw,kind);
  if(kind==='environment'){assert.equal(asset.motion,null);continue;}
  assert.deepEqual(asset.motion,decodeMotionLibrary(buildMotionLibrary(kind),kind));libraries[kind]=asset.motion;assert.ok(raw.byteLength<=4*1024*1024);
 }
 const blend=createPoseBlend(libraries);
 for(const kind of ['idle','dash_warning','dash_travel','blink_warning','blink_travel','orb_warning','orb_release','smash_warning','smash_effect'])for(const reducedMotion of [false,true])for(let i=0;i<=100;i++){
  const world={guardianAction:{kind,progress:i/100},reducedMotion};const expected=guardianPoseTarget(world),actual=blend.update(world).guardianPose;
  for(const k of Object.keys(expected))near(actual[k],expected[k],.0002);
 }
 for(let i=0;i<5;i++)for(let k=0;k<=100;k++){
  sampleMotionTrack(libraries.hero.tracks['cast'+i],k/100,scratch);const expected=playerCastPose(i,k/100);
  ANIMATION_DATA.comboKeys.forEach((key,j)=>near(scratch[j],expected[key],.000001));
 }
 const bad=buildMotionLibrary('guardian');bad.tracks.idle.values[0]=Infinity;assert.throws(()=>decodeMotionLibrary(bad,'guardian'));
 const raw=await bytes('assets/'+COMPOSITE_FILES.hero),view=new DataView(raw),j=view.getUint32(8,true),text=new TextDecoder().decode(new Uint8Array(raw,24,j)),start=text.indexOf('"motion":{"version":1');
 assert.ok(start>=0);new Uint8Array(raw)[24+start+'"motion":{"version":'.length]=50;
 const fallback=decodeCompositeAsset(raw,'hero');assert.equal(fallback.motion,null);assert.ok(fallback.vertices.length>0);
});


test('movement dock scales independently of skill buttons and reserves space for the action dock',async()=>{
 const css=await readFile(new URL('src/arena-ux.css',game),'utf8');
 assert.ok(css.includes('--ba-joystick-size:clamp(96px,24cqw,148px)'));
 assert.ok(css.includes('--ba-joystick-size:100px')&&css.includes('--ba-joystick-size:94px'));
 assert.ok(css.includes('flex:0 1 auto;')&&css.includes('grid-template-columns:minmax(0,1fr)'));
 assert.ok(css.includes('.ba-root .ba-stick{width:100%;min-width:0;max-width:100%;height:auto;aspect-ratio:1}'));
 assert.ok(!css.includes('.ba-root .ba-stick{width:78px}')&&!css.includes('.ba-left-dock{width:92px}'));
 for(const size of [94,96,100,148]){near(joystickResponse(size*.34,0,size,size).x,1);near(joystickResponse(size*.02,0,size,size).x,0);}
});


test('one attack has fixed simulation timing, one hit and no combo queue even when awakened',()=>{
 for(const tempo of [1,1.2,1.25]){
  const player={x:0,z:2,heading:0},boss={x:0,z:0,heading:0};let hits=0;
  const m=createArenaMotion({player,boss,onHit:()=>{hits++;return true;},onDamage:()=>true,guardianReady:()=>false,getPlayerPacing:()=>({move:1,tempo})});
  for(let repeat=0;repeat<3;repeat++){assert.equal(m.attack(),true);assert.equal(m.attack(),false);for(let i=0;i<11;i++)m.step(1/60,{x:0,z:0});assert.equal(hits,repeat);m.step(1/60,{x:0,z:0});assert.equal(hits,repeat+1);assert.equal(m.view().swing.index,0);for(let i=12;i<26;i++)m.step(1/60,{x:0,z:0});assert.equal(m.view().swing,null);assert.equal(hits,repeat+1);}
 }
});

test('Boss telemetry reports median and tail frame cadence',async()=>{
 const {createFrameTelemetry}=await import('../study-session-games/boss-arena-3d/src/arena-frame-telemetry.js');const t=createFrameTelemetry();for(const ms of [10,20,30,40,50])t.record(ms,2,0);const s=t.view();assert.equal(s.p50,30);assert.equal(s.p95,50);assert.equal(s.longFrames,1);
});
