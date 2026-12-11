import {multiply,transform,viewProjection,sphere,pillar,ring,disc} from './math3d.js';
import {sceneryObstructsView} from './arena-motion.js';
import {createCameraAnchor} from './arena-ux.js';
import {cameraPlacement,createCameraFraming} from './arena-camera.js';
import {createPoseBlend,getVisualBudget,renderSize} from './arena-art.js';
import {createAuthoredMeshes} from './arena-assets.js';
import {renderFamiliar} from './arena-familiar-models.js';
import {createCelestialVisualMeshes} from './arena-celestial-visuals.js';
import {createArenaEnvironment} from './arena-environment.js';
import {createCharacterRenderer} from './arena-characters.js';
import {renderRadiance} from './arena-radiance.js';
import {loadRigidMeshLibrary} from './arena-mesh-library.js';
import {createInstanceBatches} from './arena-instance-batches.js';
import {createGpuScope,assertGpuUpload} from './arena-gpu-scope.js';
import {createRealismMeshes} from './arena-realism.js';
import {createGpuPerformance} from './arena-gpu-performance.js';
import {createFrustum,sceneryBounds} from './arena-visibility.js';
import {buildOrnamentMeshes,loadOrnamentMeshes,ornamentMeshesMatch} from './arena-detail-assets.js';
import {createMaterialDetail,readMaterialDetail} from './arena-material-atlas.js';
import {createActorLod} from './arena-mesh-lod.js';
import {createDetailStream} from './arena-detail-stream.js';
const VERTEX=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in vec4 inst0;
layout(location=3) in vec4 inst1;
layout(location=4) in vec4 inst2;
layout(location=5) in vec4 instColor;
layout(location=6) in vec4 instParams;
uniform mat4 vp;
out vec3 world,n,local;
flat out vec4 colorGlow,params;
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
flat in vec4 colorGlow,params;
uniform vec3 eye;
uniform highp sampler2DArray detailMap;
uniform float detailStrength,lightingQuality;
uniform vec4 contactActors;
out vec4 frag;
void main(){
 vec3 N=normalize(n),L=vec3(-.387,.774,.503),V=normalize(eye-world);
 vec3 color=colorGlow.rgb;float glow=colorGlow.a,metal=params.x,ground=params.y,opacity=params.z;
 float diff=max(0.,dot(N,L)),facing=max(0.,dot(N,V)),rim=1.-facing;rim=rim*rim*rim;
 float spec=pow(max(0.,dot(N,normalize(L+V))),mix(9.,58.,metal));
 // No per-pixel procedural trig on the opaque surface. Optional mipmapped grain
 // on high tiers retains the original four material classes.
 vec3 base=color;
 if(detailStrength>0.&&opacity>=1.){vec2 uv=ground>.5?world.xz*.46:vec2(local.x+local.z*.57,local.y-local.z*.43)*.75;float layer=ground>.5?0.:metal>.55?1.:glow>.3?2.:3.;base*=1.+(texture(detailMap,vec3(uv,layer)).r-.5)*detailStrength;}
 if(ground>.5){vec2 grid=abs(fract(world.xz*.65-.5)-.5)/max(fwidth(world.xz*.65),vec2(.001));float seam=1.-min(min(grid.x,grid.y),1.);base*=1.-seam*.26;}
 float bounce=max(0.,dot(N,vec3(.61,.38,-.70)));
 vec3 lit=base*(.35+.69*diff)+base*vec3(.20,.28,.45)*bounce+vec3(.40,.61,1.)*rim*.16+vec3(1.,.87,.64)*spec*(.09+metal*.58)+color*glow;
 if(ground>.5&&lightingQuality>0.){float hero=1.-smoothstep(.20,.95,length(world.xz-contactActors.xy));float guardian=1.-smoothstep(.5,2.0,length(world.xz-contactActors.zw));lit*=1.-max(hero*.24,guardian*.35);}
 if(opacity<1.&&lightingQuality>1.){vec3 q=normalize(local);float bands=1.-smoothstep(.025,.12,abs(sin(q.y*12.)));lit+=color*bands*.12;}
 float fog=smoothstep(28.,85.,length(eye-world));
 frag=vec4(mix(lit,vec3(.045,.075,.13),fog*.65),opacity<1.?opacity*(.22+.78*rim):1.);
}`;
const palette={stone:[.28,.32,.36],slate:[.13,.18,.23],gold:[.72,.49,.22],silver:[.65,.71,.76],blue:[.085,.23,.43],cloth:[.07,.10,.24],cyan:[.15,.75,1],purple:[.60,.18,.92],dark:[.045,.065,.11],green:[.09,.28,.23],marble:[.35,.39,.48],ice:[.54,.86,1],violet:[.78,.48,.98],ivory:[1,.88,.58],deepGold:[.34,.23,.10],indigo:[.085,.15,.36]};
function program(gl,vertex=VERTEX,fragment=FRAGMENT){
  function compile(kind,code){const s=gl.createShader(kind);if(!s)throw Error('Arena shader allocation unavailable.');gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('Arena shader could not compile.');}return s;}
  const a=compile(gl.VERTEX_SHADER,vertex);let b;try{b=compile(gl.FRAGMENT_SHADER,fragment);}catch(error){gl.deleteShader(a);throw error;}const p=gl.createProgram();if(!p){gl.deleteShader(a);gl.deleteShader(b);throw Error('Arena program allocation unavailable.');}gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error('Arena renderer could not start.');}return p;
}
function createRenderer(canvas,authored,ornaments,materialBytes){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('This game needs WebGL 2. Try Study Standard on this device.');
  const scope=createGpuScope(gl),metrics=createGpuPerformance(gl),frustum=createFrustum();
  const viewport=gl.getParameter(gl.MAX_VIEWPORT_DIMS),renderbuffer=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),limits={width:Math.min(viewport[0],renderbuffer),height:Math.min(viewport[1],renderbuffer)};
  let stream=null,instances=null;
  try{
  const p=scope.program(program(gl)),uniforms=Object.fromEntries(['vp','eye','lightingQuality','contactActors'].map(k=>[k,gl.getUniformLocation(p,k)]));
  assertGpuUpload(gl,'Arena shader setup');
  const detailMap=createMaterialDetail(gl,scope);detailMap.upload(materialBytes);
  const geometry={ball:sphere(),facet:sphere(5,8),column:pillar(),spike:pillar(.02,1,7),ring:ring(),floor:disc(),...authored,...createCelestialVisualMeshes(),...createRealismMeshes(),...ornaments,particle:sphere(5,8),low_ball:sphere(8,12),low_ring:ring(.09,6,24)};
  instances=createInstanceBatches(gl,scope,geometry,palette,metrics);
  const lod=createActorLod();stream=createDetailStream();let resident=null,actorLod='base',actorBudget=null;
  function syncDetail(wanted){
   stream.select(wanted);const next=stream.view();if(next===resident)return;
   if(resident){instances.releaseDetail();for(const key of Object.keys(geometry))if(key.startsWith('high_'))delete geometry[key];}
   resident=next;if(next)for(const [name,data] of Object.entries(next))geometry['high_'+name]=data;
  }
  gl.enable(gl.DEPTH_TEST);
  let eye=[0,4,9],vp,quality='High',lastTime=0;const cameraAnchor=createCameraAnchor(),poses=createPoseBlend(),framing=createCameraFraming();let budget=getVisualBudget(quality);
  function draw(shape,base,color,glow=0,metal=.2,ground=0,opacity=1){instances.add(instances.resolve(shape,actorLod),base,color,glow,metal,ground,opacity);}
  function part(parent,shape,color,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,glow=0,metal=.2){draw(shape,multiply(parent,transform(x,y,z,sx,sy,sz,ry,rx,rz)),color,glow,metal);}
  // Group static scenery into stable sectors or complete obstruction groups.
  // Visibility changes update instance lists, never duplicate vertex geometry.
  const groups=new Map(),occluded=new WeakMap();
  createArenaEnvironment().forEach((prop,index)=>{
   const c={...prop,index},x=c.m[12],z=c.m[14],sector=Math.hypot(x,z)<2?'center':Math.floor((Math.atan2(z,x)+Math.PI)*2/Math.PI);
   const key=c.obstruction||sector;let g=groups.get(key);if(!g){g={obstruction:c.obstruction,props:[]};groups.set(key,g);}g.props.push(c);
  });
  for(const g of groups.values())g.bounds=sceneryBounds(g.props,geometry);
  const {hero,guardian}=createCharacterRenderer({draw,part,getBudget:()=>actorBudget||budget});
  function captureOpaque(renderGroup,level='base'){
   actorLod=level;actorBudget=level==='low'?{...budget,detail:0}:null;
   try{renderGroup();}finally{actorLod='base';actorBudget=null;}
  }
  function renderParticles(t,count){
   for(let i=0;i<count;i++){const a=i*2.399+t*.08,r=5+(i%5)*1.3;draw('particle',transform(Math.sin(a)*r,.7+(i%7)*.47+Math.sin(t+i)*.2,Math.cos(a)*r,.035,.045,.035),'cyan',.8);}
  }
  function render(world,settings){
    quality=settings.quality;budget=getVisualBudget(quality);
    const {w,h}=renderSize(canvas.clientWidth,canvas.clientHeight,window.devicePixelRatio,quality,settings.resolutionScale,limits);
    metrics.begin();instances.begin();try{
    syncDetail(quality==='High'||quality==='Ultra');detailMap.setEnabled(quality==='High'||quality==='Ultra');
    world=poses.update(world,world.t-lastTime);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const {player,boss,t,camera}=world;
    const elapsed=t-lastTime,anchor=cameraAnchor.update(player,elapsed,world.reducedMotion);lastTime=t;
    framing.prepare(elapsed,world.reducedMotion);
    const placement=cameraPlacement(camera,anchor,boss,canvas.clientWidth<canvas.clientHeight,framing);eye=placement.eye;const target=placement.target;
    vp=viewProjection(eye,[target.x,1.55,target.z],w/h);frustum.update(vp);
    gl.viewport(0,0,w,h);gl.clearColor(.045,.075,.13,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p);
    gl.uniformMatrix4fv(uniforms.vp,false,vp);gl.uniform3fv(uniforms.eye,eye);detailMap.bind(p,budget.materialStrength);gl.uniform1f(uniforms.lightingQuality,budget.lighting);gl.uniform4f(uniforms.contactActors,player.x,player.z,boss.x,boss.z);
    const viewEye={x:eye[0],z:eye[2]};
    for(const group of groups.values()){
     if(!frustum.visible(group.bounds)){metrics.cull(group.props.length);continue;}
     const o=group.obstruction;
     if(o){const radius=(o.radius||1.25)*(occluded.get(o)?1.18:1);const hide=sceneryObstructsView(o,viewEye,player,radius)||sceneryObstructsView(o,viewEye,target,radius)||(camera.mode==='guardian'&&sceneryObstructsView(o,viewEye,boss,radius));occluded.set(o,hide);if(hide){metrics.cull(group.props.length);continue;}}
     instances.includeStatic(group,budget.detail,quality==='Low');
    }
    const activeKeys=new Set(['hero','guardian']);for(const f of world.summons||[])activeKeys.add(f.id??f);lod.begin(activeKeys);
    const guardianLod=lod.choose('guardian',boss,eye,h,quality,4.2),heroLod=lod.choose('hero',player,eye,h,quality,2.2);
    captureOpaque(()=>guardian(boss,t,!settings.eligible,world),guardianLod);
    captureOpaque(()=>hero(player,t,world),heroLod);
    const ga=world.guardianAction,magicColor=world.phase===3?'gold':world.phase===2?'violet':[1,.38,.08],magicAccent=world.phase===3?'ivory':world.phase===2?'ice':[1,.85,.30];
    const aegis=world.guardianAegis,showAegis=Boolean(aegis)&&settings.phase!=='victory';
    captureOpaque(()=>{
    if(ga?.kind==='orb_warning'){draw('ball',transform(boss.x+Math.sin(boss.heading)*1.05,2.6,boss.z+Math.cos(boss.heading)*1.05,.22+ga.progress*.22,.32,.22+ga.progress*.22),magicColor,1.25);
      if(ga.target)draw('facet',transform(ga.target.x,1.9,ga.target.z,.12,.22,.12),ga.locked?[1,.32,.08]:[1,.75,.24],1.1);
    }
    for(const p of world.projectiles||[]){draw('ball',transform(p.x,1.15,p.z,.38,.38,.38),magicColor,1.25);draw('ball',transform(p.x,1.15,p.z,.19,.19,.19),magicAccent,1.4);}
    if(ga?.kind==='smash_warning'||ga?.kind==='smash_effect'){const brightness=ga.kind==='smash_warning'?.6+ga.progress:1.5*(1-ga.progress);for(const side of [-1,1])draw('facet',transform(boss.x+side*1.1*Math.cos(boss.heading),2.55,boss.z-side*1.1*Math.sin(boss.heading),.24,.32,.24),magicColor,brightness);}
    // Charging crystals remain above the guardian, never on the floor.
    if(showAegis&&!aegis.active){const count=world.reducedMotion?2:3;for(let i=0;i<count;i++){const a=i*2*Math.PI/count+(world.reducedMotion?0:t*.65),r=1.05-.32*aegis.progress;draw('crystal',transform(boss.x+Math.cos(a)*r,4.25,boss.z+Math.sin(a)*r,.10,.17+.14*aegis.progress,.10,a),'ivory',.20+.45*aegis.progress);}}
    });
    for(const f of world.summons||[]){const level=lod.choose(f.id??f,f,eye,h,quality,1.8);captureOpaque(()=>renderFamiliar(f,t,{part,reducedMotion:world.reducedMotion,cameraYaw:camera.orbit,detail:level==='low'?0:budget.detail}),level);}
    captureOpaque(()=>{
    if(world.specialWarning){const w=world.specialWarning;draw('crystal',transform(w.x,4.6,w.z,.21,.33,.21),w.id==='convergence'?'gold':'purple',1.2);}
    renderRadiance({world,draw,detail:budget.detail});
    });
    if(!world.reducedMotion)renderParticles(t,budget.particles);
    instances.renderOpaque();
    // Translucent magical domes after the opaque scene. No ground expansion.
    const domes=[];
    if(showAegis&&aegis.active)domes.push({x:boss.x,y:2.15,z:boss.z,sx:2.0,sy:2.25,sz:1.9,color:'violet',glow:aegis.flash>0?.95:.36,alpha:aegis.flash>0?.50:.26});
    if(world.barrier>0)domes.push({x:player.x,y:1.12,z:player.z,sx:1.05,sy:1.12,sz:1.05,color:'cyan',glow:world.blockedFlash>0?1.15:.42,alpha:world.blockedFlash>0?.58:.29});
    if(domes.length){
      const distance=d=>Math.hypot(d.x-eye[0],d.y-eye[1],d.z-eye[2]);domes.sort((a,b)=>distance(b)-distance(a));
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      try{for(const d of domes)instances.transparent(quality==='Low'||quality==='Medium'?'low_ball':'ball',transform(d.x,d.y,d.z,d.sx,d.sy,d.sz),d.color,d.glow,.12,0,d.alpha);}
      finally{gl.depthMask(true);gl.disable(gl.BLEND);}
    }

    }finally{instances.end();metrics.end({width:w,height:h,quality,...instances.stats(),materialBytes:detailMap.residentBytes(),detailResident:Boolean(resident)});}
  }
  let closed=false;
  return {render,performance:metrics.view,useMaterialDetail(bytes){if(!closed)detailMap.upload(bytes);},useOrnamentMeshes(next){if(!closed)Object.assign(geometry,next);},useAuthoredMeshes(next){if(!closed)Object.assign(geometry,next);},dispose({lost=false}={}){if(closed)return;closed=true;stream.dispose();metrics.dispose(lost);instances.dispose();scope.dispose({lost});}};
  }catch(error){stream?.dispose();metrics.dispose();instances?.dispose();scope.dispose({lost:gl.isContextLost()});throw error;}
}

// Context restoration rebuilds all GPU resources; study state remains outside the renderer.
export function createScene(canvas,onLost,onContext=()=>{}){
 let authored=createAuthoredMeshes(),ornaments=buildOrnamentMeshes(),materialBytes=null,renderer=createRenderer(canvas,authored,ornaments,materialBytes),disposed=false,lost=false;
 const assetAbort=new AbortController();
 // Start immediately with exact procedural geometry; validated equivalent assets feed future layouts and restoration.
 void (async()=>{
  // Prioritize materials, then read the equivalent geometry libraries sequentially.
  try{const bytes=await readMaterialDetail(assetAbort.signal);if(!disposed&&bytes){materialBytes=bytes;renderer?.useMaterialDetail(bytes);}}catch{}
  if(disposed)return;
  try{const meshes=await loadRigidMeshLibrary(authored,assetAbort.signal);if(!disposed&&meshes){authored=meshes;renderer?.useAuthoredMeshes(meshes);}}catch{}
  if(disposed)return;
  try{const meshes=await loadOrnamentMeshes(assetAbort.signal);if(!disposed&&meshes&&ornamentMeshesMatch(ornaments,meshes)){ornaments=meshes;renderer?.useOrnamentMeshes(meshes);}}catch{}
 })();
 const lose=e=>{e.preventDefault();if(disposed||lost)return;lost=true;renderer?.dispose({lost:true});renderer=null;onContext(true);};
 const restore=()=>{if(disposed||!lost)return;try{renderer=createRenderer(canvas,authored,ornaments,materialBytes);lost=false;onContext(false);}catch(e){onLost('Arena graphics could not recover. Reopen the encounter.');}};
 canvas.addEventListener('webglcontextlost',lose);canvas.addEventListener('webglcontextrestored',restore);
 return {performance:()=>renderer?.performance()??null,render(world,settings){if(!lost&&!disposed)renderer?.render(world,settings);},dispose(){if(disposed)return;disposed=true;assetAbort.abort();canvas.removeEventListener('webglcontextlost',lose);canvas.removeEventListener('webglcontextrestored',restore);renderer?.dispose({lost});renderer=null;authored=null;ornaments=null;materialBytes=null;}};
}
