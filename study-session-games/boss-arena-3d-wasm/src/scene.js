import * as platform from 'studyverse/sdk';
import {attachContextLossHandler,reportGraphicsDiagnostic} from 'studyverse/sdk';
import {multiply,multiplyFixed,transform,viewProjection,beginMatrixFrame,endMatrixFrame,warmMatrixPool,matrixFrameGrowth} from './math3d.js';
import {sceneryObstructsView} from './arena-motion.js';
import {createCameraAnchor} from './arena-ux.js';
import {cameraPlacement,createCameraFraming} from './arena-camera.js';
import {display} from './platform-display.js';
import {getVisualBudget,renderSize} from './arena-art.js';
import {createBodyPlayback,bodyPartMatrix} from './arena-body-palettes.js';
import {GROUPS,RADII} from '../scenery-data.js';
import {renderCastFocus} from './arena-cast-effects.js';
import {PLAYER_ATTACK} from './arena-combo.js';
import {createCompositeRenderer} from './arena-composite-renderer.js';
import {actorVariant,castVariant,familiarAsset} from './arena-composite-format.js';
import {renderRadiance} from './arena-radiance.js';
import {createInstanceBatches} from './arena-instance-batches.js';
import {createGpuScope,assertGpuUpload} from './arena-gpu-scope.js';
import {createGpuPerformance} from './arena-gpu-performance.js';
import {createMaterialDetail} from './arena-material-atlas.js';
import {createActorLod} from './arena-mesh-lod.js';
import {createArenaViewport} from './arena-viewport.js';
import {createShieldPlan} from './arena-shield-visuals.js';
import {createTransparentShield} from './arena-transparent-shield.js';
import {RIGID_LOCAL_ROWS} from './arena-rigid-local-data.js';
import {createRenderKey} from './arena-render-cache.js';
const RIGID_LOCAL=RIGID_LOCAL_ROWS.map(row=>new Float32Array(row));
const RIGID_DIAGONAL=RIGID_LOCAL.map(m=>m[1]===0&&m[2]===0&&m[4]===0&&m[6]===0&&m[8]===0&&m[9]===0);
const VERTEX=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in vec4 inst0;
layout(location=3) in vec4 inst1;
layout(location=4) in vec4 inst2;
layout(location=5) in vec4 instColor;
layout(location=6) in vec2 instParams;
uniform mat4 vp;
out vec3 world,n,local;
flat out vec4 colorGlow;
flat out vec2 params;
void main(){
 vec3 a=inst0.xyz,b=inst1.xyz,c=inst2.xyz;
 world=a*pos.x+b*pos.y+c*pos.z+vec3(inst0.w,inst1.w,inst2.w);
 local=pos;
 n=normalize(mat3(a/max(dot(a,a),1e-12),b/max(dot(b,b),1e-12),c/max(dot(c,c),1e-12))*norm);
 colorGlow=instColor;params=instParams;gl_Position=vp*vec4(world,1.);
}`;
const FRAGMENT=`#version 300 es
precision highp float;
in vec3 world,n,local;
flat in vec4 colorGlow;
flat in vec2 params;
uniform vec3 eye;
uniform highp sampler2DArray detailMap;
uniform float detailStrength,lightingQuality,gridLayer,contactQuality,guardianScale;
uniform vec4 contactActors;
out vec4 frag;
// Filter the authored grout profile separately along each tile axis. A
// distant row can be much shorter than it is wide. Switching the whole
// tile between mip levels blurred both directions as the camera moved.
float floorSeam(vec2 tile){
 const float halfWidth=4./256.;
 vec2 footprint=max(fwidth(tile),vec2(halfWidth));
 vec2 weight=halfWidth/footprint;
 vec2 fade=1.-smoothstep(vec2(.12),vec2(.55),footprint);
 if(max(fade.x,fade.y)<=0.)return 0.;
 vec2 d=abs(fract(tile+.5)-.5)*weight;
 float x=textureLod(detailMap,vec3(d.x,.5,gridLayer),0.).r*weight.x*fade.x;
 float z=textureLod(detailMap,vec3(.5,d.y,gridLayer),0.).r*weight.y*fade.y;
 return max(x,z);
}
void main(){
 vec3 color=colorGlow.rgb;float glow=colorGlow.a,metal=params.x,ground=params.y;
 // No per-pixel procedural trig on the opaque surface. Optional mipmapped grain
 // on high tiers retains the original four material classes.
 vec3 base=color;
 if(detailStrength>0.){vec2 uv=ground>.5?world.xz*.46:vec2(local.x+local.z*.57,local.y-local.z*.43)*.75;float layer=ground>.5?0.:metal>.55?1.:glow>.3?2.:3.;base*=1.+(texture(detailMap,vec3(uv,layer)).r-.5)*detailStrength;}
 if(ground>.5){
   if(ground<1.5)base*=1.-floorSeam(world.xz*.65)*.26;
   // World-space contact lobes follow the key light. Bound their reach
   // to the actor footprints, independently of camera angle or distance.
   vec3 lit=base*vec3(.93,.94,.96)+color*glow;
   if(contactQuality>0.){
     vec2 a=world.xz-contactActors.xy,b=(world.xz-contactActors.zw)/max(.05,guardianScale);
     float da=dot(a,a),db=dot(b,b);
     if(da<2.25||db<9.){
       float hero=1.-smoothstep(.04,.9,da),guardian=1.-smoothstep(.25,4.,db);
       float shade=max(hero*.21,guardian*.31);
       if(contactQuality>1.)shade+=.07*max(hero*hero,guardian*guardian);
       if(contactQuality>2.){
         vec2 dir=vec2(.613,-.790);
         vec2 across=vec2(-dir.y,dir.x);
         vec2 h=vec2((dot(a,dir)-.36)*1.05,dot(a,across)*1.75);
         vec2 g=vec2((dot(b,dir)-.64)*.47,dot(b,across)*.82);
         shade+=.11*(1.-smoothstep(.04,1.,min(dot(h,h),dot(g,g))));
       }
       lit*=1.-shade;
     }
   }
   // Distance fog quantizes into moving arcs on flat stone and inlays.
   frag=vec4(lit,1.);
   return;
 }
 vec3 N=normalize(n),L=vec3(-.387,.774,.503),V=normalize(eye-world);
 float diff=max(0.,dot(N,L)),rim=1.-max(0.,dot(N,V));rim=rim*rim*rim;
 float spec=lightingQuality>0.?pow(max(0.,dot(N,normalize(L+V))),mix(9.,58.,metal)):0.;
 float bounce=lightingQuality>0.?max(0.,dot(N,vec3(.61,.38,-.70))):0.;
 vec3 ambient=mix(vec3(.32,.275,.245),vec3(.38,.415,.46),N.y*.5+.5);
 vec3 lit=base*(ambient+vec3(.69,.66,.61)*diff)+base*vec3(.16,.21,.32)*bounce+vec3(.40,.61,1.)*rim*.16+vec3(1.,.87,.64)*spec*(.09+metal*.58)+color*glow;
 float fog=smoothstep(28.,85.,length(eye-world));
 frag=vec4(mix(lit,vec3(.045,.075,.13),fog*.65),1.);
}`;
const palette={stone:[.28,.32,.36],slate:[.13,.18,.23],gold:[.72,.49,.22],silver:[.65,.71,.76],blue:[.085,.23,.43],cloth:[.07,.10,.24],cyan:[.15,.75,1],purple:[.60,.18,.92],dark:[.045,.065,.11],green:[.09,.28,.23],marble:[.35,.39,.48],ice:[.54,.86,1],violet:[.78,.48,.98],ivory:[1,.88,.58],deepGold:[.34,.23,.10],indigo:[.085,.15,.36]};
function program(gl,vertex=VERTEX,fragment=FRAGMENT){
  function compile(kind,code){const s=gl.createShader(kind);if(!s)throw Error('Arena shader allocation unavailable.');gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('Arena shader could not compile.');}return s;}
  const a=compile(gl.VERTEX_SHADER,vertex);let b;try{b=compile(gl.FRAGMENT_SHADER,fragment);}catch(error){gl.deleteShader(a);throw error;}const p=gl.createProgram();if(!p){gl.deleteShader(a);gl.deleteShader(b);throw Error('Arena program allocation unavailable.');}gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error('Arena renderer could not start.');}return p;
}
function createRenderer(canvas,assets){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl){reportGraphicsDiagnostic({code:'capability_unsupported',stage:'init',severity:'error',rendererKind:'webgl2',rendererSupport:'unsupported'});throw Error('This game needs WebGL 2. Try Study Standard on this device.');}
  const scope=createGpuScope(gl),metrics=createGpuPerformance(gl),frustum=assets.visibility;
  const viewport=gl.getParameter(gl.MAX_VIEWPORT_DIMS),renderbuffer=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),limits={width:Math.min(viewport[0],renderbuffer),height:Math.min(viewport[1],renderbuffer)};
  let instances=null,viewportSize=null;
  try{
  viewportSize=createArenaViewport(canvas);const p=scope.program(program(gl)),uniforms=Object.fromEntries(['vp','eye','lightingQuality','contactActors','contactQuality','guardianScale'].map(k=>[k,gl.getUniformLocation(p,k)]));
  assertGpuUpload(gl,'Arena shader setup');
  const detailMap=createMaterialDetail(gl,scope);detailMap.upload(assets.material);
  const geometry={...assets.base,...Object.fromEntries(Object.entries(assets.high).map(([name,m])=>['high_'+name,m]))};
  instances=createInstanceBatches(gl,scope,geometry,palette,metrics);instances.warmBase();warmMatrixPool();
  const shieldRenderer=createTransparentShield(gl,scope,assets.shield,program,metrics),shieldPlan=createShieldPlan(frustum.visibleSphere);
  const lod=createActorLod(),activeKeys=new Set();let resident=false,actorLod='base',actorBudget=null;
  function syncDetail(wanted){resident=wanted;}
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  let animationMs=0;
  let eye=[0,4,9],vp,lastTime=0,resizeCount=0;const motion=Object.fromEntries(Object.entries(assets.composites||{}).filter(([,a])=>a.motion).map(([k,a])=>[k,a.motion]));
  const animationAssets=Object.keys(motion).length,animationBytes=Object.values(assets.composites).reduce((n,a)=>n+(a.motion?.byteLength||0)+(a.body?.byteLength||0),0);
  const cameraAnchor=createCameraAnchor(),bodyPlayback=createBodyPlayback(),framing=createCameraFraming();const quality='Medium',budget=getVisualBudget(),lowActorBudget={...budget,detail:0};
  function draw(shape,base,color,glow=0,metal=.2,ground=0){const level=actorLod,name=instances.resolve(shape,level);if(!frustum.visibleActor(base,RADII[name]||2)){metrics.cull();return;}instances.add(name,base,color,glow,metal,ground);}
  // The echo and warning transforms are rotation plus scale. Test their
  // enclosing sphere before building a matrix or recording an instance.
  function drawArc(x,y,z,sx,sy,sz,rx,rz,color,glow,metal){
   const name=instances.resolve('energyArc',actorLod);
   const radius=(RADII[name]||2)*Math.max(Math.abs(sx),Math.abs(sy),Math.abs(sz));
   if(!frustum.visibleSphere(x,y,z,radius)){metrics.cull();return;}
   instances.add(name,transform(x,y,z,sx,sy,sz,0,rx,rz),color,glow,metal,0);
  }
  const composite=createCompositeRenderer(gl,scope,assets.composites,program,FRAGMENT,metrics);
  function visualDraw(shape,base,color,glow=0,metal=.2,ground=0){if(!composite.record(shape,base,color,-1,glow,metal,ground))draw(shape,base,color,glow,metal,ground);}
  // Standalone cues use their own required prebuilt mesh instances, not a body fallback.
  function effectPart(parent,shape,color,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,glow=0,metal=.2){draw(shape,multiply(parent,transform(x,y,z,sx,sy,sz,ry,rx,rz)),color,glow,metal);}
  effectPart.fixed=(parent,shape,color,index,glow=0,metal=.2)=>draw(shape,index===50?parent:multiplyFixed(parent,RIGID_LOCAL[index],RIGID_DIAGONAL[index]),color,glow,metal);
  function composedPart(parent,shape,color,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,glow=0,metal=.2){visualDraw(shape,multiply(parent,transform(x,y,z,sx,sy,sz,ry,rx,rz)),color,glow,metal);}
  function compose(kind,key,run,visible=true,identity=null){return composite.capture(kind,key,run,visible,identity);}
  const anchorMatrix=new Float32Array(16);
  function bakedBody(kind,key,actor,world,visible,identity,protectedState=false){
   const asset=assets.composites[kind],variant=asset.variants[key],placement=transform(actor.x,0,actor.z,1,1,1,actor.heading||0);
   if(!variant)throw Error('Required character graphics variant is unavailable.');
   let focus=null,bodyRoot=null,energy=0;
   // A cast or shield can cross into view even when its owner is outside.
   const needsAttachment=(kind==='hero'&&world.swing)||(kind==='guardian'&&protectedState);
   if(!visible&&!needsAttachment)metrics.cull(variant.shapes.length);
   else composite.captureBaked(kind,key,data=>{
    const start=performance.now();
    energy=bodyPlayback.sample(kind,asset,key,world,actor,data);
    animationMs+=performance.now()-start;
    if(kind==='hero'&&world.swing&&energy>=.025){const index=variant.locals.lastIndexOf(14);if(index<0)throw Error('Required cast attachment is missing.');focus=multiply(placement,bodyPartMatrix(data,variant.slots[index],anchorMatrix));}
    if(kind==='guardian'&&protectedState){const index=variant.locals.indexOf(26);if(index<0)throw Error('Required guardian attachment is missing.');bodyRoot=multiply(placement,bodyPartMatrix(data,variant.slots[index],anchorMatrix));}
   },placement,visible,identity);
   if(kind==='hero'){
    if(focus){const detail=actorBudget?.detail??budget.detail,color=PLAYER_ATTACK.color;
     compose('effects','cast:'+castVariant(actorLod,detail,world.reducedMotion),()=>renderCastFocus(focus,world.swing,{energy},color,{part:composedPart,detail,reducedMotion:world.reducedMotion}));}
   }else if(kind==='guardian'){
    if(bodyRoot)for(const side of [-1,1])effectPart(bodyRoot,'crystal','ice',side*1.23,3.6,-.12,.10,.29,.10,world.reducedMotion?0:world.t*.35,0,side*.20,.55);
   }else if(actor.state!=='disperse'&&actor.state!=='appear'){
    const floating=kind==='astral'||kind==='solar',badge=transform(actor.x,floating?2.16:1.76,actor.z,1,1,1,world.camera.orbit),ratio=Math.max(0,Math.min(1,actor.health/actor.maximum));
    effectPart.fixed(badge,'plinth','dark',108);
    if(ratio>0)effectPart(badge,'plinth',kind==='stone'||kind==='solar'?'gold':'cyan',-.35*(1-ratio),.005,0,.35*ratio,.027,.055,0,0,0,.7);
    if(actor.state==='charge')effectPart.fixed(badge,'crystal','gold',109,1.1);
   }
  }
  const groups=GROUPS,occluded=new WeakMap(),visibilityKey=createRenderKey(11),visibleGroups=[];let hiddenProps=0;
  composite.configureEnvironment(groups.length);
  function captureOpaque(renderGroup,level='base'){
   actorLod=level;actorBudget=level==='low'?lowActorBudget:null;
   try{renderGroup();}finally{actorLod='base';actorBudget=null;}
  }
  // Only ambient motes use a deferred visual clock. Guardian telegraphs,
  // movement, summons, protection and damage always use the encounter clock.
  const motes=new Float32Array(budget.particles*3);
  let moteTime=0,hasMotes=false;
  function sampleMotes(){
   for(let i=0;i<budget.particles;i++){
    const angle=i*2.399+moteTime*.08,r=5+(i%5)*1.3;
    motes[i*3]=Math.sin(angle)*r;
    motes[i*3+1]=.7+(i%7)*.47+Math.sin(moteTime+i)*.2;
    motes[i*3+2]=Math.cos(angle)*r;
   }
   hasMotes=true;
  }
  const ambient=platform.createAnimationScheduler?.({budgetMs:1});
  ambient?.add(sampleMotes,{far:true});
  function renderParticles(t,dt){
   moteTime=t;
   if(!hasMotes||!ambient||dt<=0)sampleMotes();
   else ambient.update(dt);
   const count=Math.ceil(budget.particles*(platform.getPerformanceProfile?.().particleScale??1));
   for(let i=0;i<count*3;i+=3)draw('facet',transform(motes[i],motes[i+1],motes[i+2],.035,.045,.035),'cyan',.8);
  }
  const contactLevels={off:0,low:1,medium:2,high:3};
  let lastScale=0,lastWidth=0,lastHeight=0,lastDpr=0,backing=null;
  function render(world,settings){
    const size=viewportSize.read(),scale=budget.scale*display.scale;if(!backing||scale!==lastScale||size.width!==lastWidth||size.height!==lastHeight||size.dpr!==lastDpr){lastWidth=size.width;lastHeight=size.height;lastDpr=size.dpr;lastScale=scale;backing=renderSize(lastWidth,lastHeight,lastDpr,quality,scale,limits);}const {w,h}=backing;
    animationMs=0;
    let visibilityMs=0,assemblyMs=0,submissionMs=0,shieldShells=0,shieldFallbacks=0;metrics.begin();instances.begin();composite.begin(world.summons);beginMatrixFrame();try{
    syncDetail(budget.materialStrength>0);detailMap.setEnabled(budget.materialStrength>0);
    const visualDt=Number.isFinite(world.presentationDt)?world.presentationDt:world.t-lastTime;
    // One logical resize per selected target; do not assign unchanged dimensions.
    if(canvas.width!==w||canvas.height!==h){if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;resizeCount++;}
    const {player,boss,t,camera}=world;
    const lowPower=platform.getPerformanceProfile?.().tier==='low';
    const contactQuality=contactLevels[display.shadow]??(lowPower?1:2);
    const guardianScale=world.victory?Math.max(.05,1-world.victory):1;
    const follow=camera.mode==='follow',guardianFocus=camera.mode==='guardian';
    const direct=follow||camera.mode==='crystal';
    if(direct)cameraAnchor.reset();
    const anchor=direct?player:cameraAnchor.update(player,visualDt,world.reducedMotion);
    lastTime=t;
    framing.prepare(visualDt,world.reducedMotion,camera.mode);
    const placement=cameraPlacement(camera,anchor,boss,size.width<size.height,framing,w/h);eye=placement.eye;const target=placement.target;
    vp=viewProjection(eye,[target.x,1.55,target.z],w/h);frustum.update(vp);
    display.begin();
    gl.viewport(0,0,w,h);gl.clearColor(.045,.075,.13,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p);
    gl.uniformMatrix4fv(uniforms.vp,false,vp);gl.uniform3fv(uniforms.eye,eye);detailMap.bind(p,budget.materialStrength);gl.uniform1f(uniforms.lightingQuality,budget.lighting);gl.uniform4f(uniforms.contactActors,player.x,player.z,boss.x,boss.z);
    gl.uniform1f(uniforms.contactQuality,contactQuality);gl.uniform1f(uniforms.guardianScale,guardianScale);
    const visibilityStarted=performance.now();
    // Only Guardian focus checks scenery against the guardian directly.
    const sameVisibility=visibilityKey.matches(eye[0],eye[1],eye[2],target.x,target.z,
      player.x,player.z,guardianFocus?boss.x:0,guardianFocus?boss.z:0,w/h,guardianFocus?1:0);
    if(!sameVisibility){
      const viewEye={x:eye[0],z:eye[2]};
      visibleGroups.length=0;hiddenProps=0;
      for(const group of groups){
        if(!frustum.visibleBox(group.bounds)){hiddenProps+=group.count;continue;}
        const o=group.obstruction;
        if(o){
          const radius=(o.radius||1.25)*(occluded.get(o)?1.18:1);
          const hide=sceneryObstructsView(o,viewEye,player,radius)||
            (!follow&&sceneryObstructsView(o,viewEye,target,radius))||
            (guardianFocus&&sceneryObstructsView(o,viewEye,boss,radius));
          occluded.set(o,hide);
          if(hide){hiddenProps+=group.count;continue;}
        }
        visibleGroups.push(group);
      }
      composite.setEnvironment(visibleGroups,budget.detail);
    }
    metrics.cull(hiddenProps);
    visibilityMs=performance.now()-visibilityStarted;const assemblyStarted=performance.now();
    activeKeys.clear();activeKeys.add('hero');activeKeys.add('guardian');for(const f of world.summons||[])activeKeys.add(f.id??f);lod.begin(activeKeys);
    const guardianLod=lod.choose('guardian',boss,eye,h,quality,4.2),heroLod=lod.choose('hero',player,eye,h,quality,2.2);
    captureOpaque(()=>bakedBody('guardian',actorVariant(guardianLod,guardianLod==='low'?0:budget.detail,Math.max(1,Math.min(3,world.phase||1))),boss,world,frustum.visibleSphere(boss.x,2.2,boss.z,4.5),'guardian',!settings.eligible),guardianLod);
    captureOpaque(()=>bakedBody('hero',actorVariant(heroLod,heroLod==='low'?0:budget.detail,world.awaken>0?1:0),player,world,frustum.visibleSphere(player.x,1.2,player.z,3.2),'hero'),heroLod);
    const ga=world.guardianAction,magicColor=world.phase===3?'gold':world.phase===2?'violet':[1,.38,.08],magicAccent=world.phase===3?'ivory':world.phase===2?'ice':[1,.85,.30];
    const aegis=world.guardianAegis,showAegis=Boolean(aegis)&&settings.phase!=='victory';
    captureOpaque(()=>{
    if(ga?.kind==='orb_warning'){const run=()=>{visualDraw('ball',transform(boss.x+Math.sin(boss.heading)*1.05,2.6,boss.z+Math.cos(boss.heading)*1.05,.22+ga.progress*.22,.32,.22+ga.progress*.22),magicColor,1.25);if(ga.target)visualDraw('facet',transform(ga.target.x,1.9,ga.target.z,.12,.22,.12),ga.locked?[1,.32,.08]:[1,.75,.24],1.1);};if(ga.target)compose('effects','orb-warning',run);else run();}
    const projectiles=world.projectiles||[];
    for(const projectile of projectiles){
     const {x,z}=projectile;
     if(!frustum.visibleSphere(x,1.15,z,1)){metrics.cull(2);continue;}
     const run=()=>{
      visualDraw('ball',transform(x,1.15,z,.38,.38,.38),magicColor,1.25);
      visualDraw('ball',transform(x,1.15,z,.19,.19,.19),magicAccent,1.4);
     };
     if(projectiles.length===1)compose('effects','orb',run);else run();
    }
    if(ga?.kind==='smash_warning'||ga?.kind==='smash_effect'){const brightness=ga.kind==='smash_warning'?.6+ga.progress:1.5*(1-ga.progress);for(const side of [-1,1])draw('facet',transform(boss.x+side*1.1*Math.cos(boss.heading),2.55,boss.z-side*1.1*Math.sin(boss.heading),.24,.32,.24),magicColor,brightness);}
    // Charging crystals remain above the guardian, never on the floor.
    if(showAegis&&!aegis.active){const count=world.reducedMotion?2:3;compose('effects','recharge:'+count,()=>{for(let i=0;i<count;i++){const a=i*2*Math.PI/count+(world.reducedMotion?0:t*.65),r=1.05-.32*aegis.progress;visualDraw('crystal',transform(boss.x+Math.cos(a)*r,4.25,boss.z+Math.sin(a)*r,.10,.17+.14*aegis.progress,.10,a),'ivory',.20+.45*aegis.progress);}},frustum.visibleSphere(boss.x,4.25,boss.z,1.5));}
    });
    for(const f of world.summons||[]){const level=lod.choose(f.id??f,f,eye,h,quality,1.8);captureOpaque(()=>bakedBody(familiarAsset(f),actorVariant(level,level==='low'?0:budget.detail),f,world,frustum.visibleSphere(f.x,1.2,f.z,2.6),'familiar:'+f.id),level);}
    captureOpaque(()=>{
    if(world.specialWarning){const w=world.specialWarning;draw('crystal',transform(w.x,4.6,w.z,.21,.33,.21),w.id==='convergence'?'gold':'purple',1.2);}
    renderRadiance({world,effectMotion:motion.effects,draw,drawArc,detail:budget.detail,compose:(key,run)=>compose('effects',key,()=>run(visualDraw))});
    });
    if(!world.reducedMotion)renderParticles(t,visualDt);
    const shield=shieldPlan.select({player,boss,guardianAegis:aegis,barrier:world.barrier,blockedFlash:world.blockedFlash,showGuardian:showAegis,t,reducedMotion:world.reducedMotion,quality,resolutionScale:budget.scale,available:Boolean(shieldRenderer),eye,width:w,height:h});
    shieldShells=shield.shells.length;
    assemblyMs=performance.now()-assemblyStarted;const submissionStarted=performance.now();instances.renderOpaque();composite.render({vp,eye,player,boss,budget,detailMap,contactQuality,guardianScale,restoreWinding:instances.restoreWinding});shieldRenderer.render(shield.shells,vp,eye,instances.restoreWinding);if(display.finish())instances.restoreWinding();submissionMs=performance.now()-submissionStarted;

    }finally{display.cancel();endMatrixFrame();instances.end();metrics.end({width:w,height:h,quality,resizeCount,visibilityMs,animationMs,assemblyMs,submissionMs,matrixGrowth:matrixFrameGrowth(),animationAssets,animationBytes,...instances.stats(),...composite.stats(),shieldShells,shieldFallbacks,shieldAvailable:true,shieldMeshBytes:shieldRenderer.meshBytes,materialBytes:detailMap.residentBytes()+shieldRenderer.textureBytes+display.bytes,detailEnabled:Boolean(resident)});}
  }
  let closed=false;
  return {gl,render,setGpuTiming:metrics.setEnabled,performance:metrics.view,dispose({lost=false}={}){if(closed)return;closed=true;ambient?.dispose();viewportSize?.dispose();metrics.dispose(lost);instances.dispose();scope.dispose({lost});}};
  }catch(error){viewportSize?.dispose();metrics.dispose();instances?.dispose();scope.dispose({lost:gl.isContextLost()});throw error;}
}

// Validated launch assets are borrowed by each graphics generation.
export function createScene(canvas,assets,onLost,onContext=()=>{}){
 let renderer=createRenderer(canvas,assets),disposed=false,lost=false,gpuTiming=false;
 display.attach(canvas,renderer.gl,true);
 reportGraphicsDiagnostic({code:'unknown_error',stage:'init',severity:'info',rendererKind:'webgl2',rendererSupport:'supported'});
 const recovery=attachContextLossHandler(canvas,{
  onLost(){if(disposed)return;lost=true;renderer?.dispose({lost:true});renderer=null;onContext(true);},
  onRebuildResources(){if(!disposed){renderer=createRenderer(canvas,assets);renderer.setGpuTiming(gpuTiming);}},
  onRestored(){if(disposed)return;lost=false;onContext(false);},
  onRestoreFailed(){if(!disposed)onLost('Arena graphics could not recover. Reopen the encounter.');}
 });
 return {setGpuTiming(value){gpuTiming=Boolean(value);renderer?.setGpuTiming(gpuTiming);},performance:()=>renderer?.performance()??null,render(world,settings){
  if(lost||disposed||!renderer)return;
  renderer.render(world,settings);
  // Active-frame diagnostics are reported by the session loop from its existing telemetry.
 },dispose(){if(disposed)return;disposed=true;display.dispose();recovery.dispose();renderer?.dispose({lost});renderer=null;}};
}
