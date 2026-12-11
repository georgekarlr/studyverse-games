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
import {RIG_VERTEX,rigFragment,createRigidBatchRenderer} from './arena-rigid-batch.js';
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
layout(location=5) in vec4 inst3;
uniform bool instanced;
uniform mat4 model,vp;
uniform mat3 normalModel;
out vec3 world,n,local;
void main(){mat4 m=instanced?mat4(inst0,inst1,inst2,inst3):model;vec4 w=m*vec4(pos,1.);world=w.xyz;local=pos;mat3 nm=normalModel;if(instanced){vec3 a=m[0].xyz,b=m[1].xyz,c=m[2].xyz;nm=mat3(a/max(dot(a,a),1e-12),b/max(dot(b,b),1e-12),c/max(dot(c,c),1e-12));}n=normalize(nm*norm);gl_Position=vp*w;}`;
const FRAGMENT=`#version 300 es
precision highp float;
in vec3 world,n,local;
uniform vec3 eye,color;
uniform float glow,metal,ground,opacity;
uniform highp sampler2DArray detailMap;
uniform float detailStrength,lightingQuality;
 uniform vec4 contactActors;
out vec4 frag;
void main(){
 vec3 normal=normalize(n),light=normalize(vec3(-.5,1.,.65)),v=normalize(eye-world);
 float d=max(0.,dot(normal,light)),spec=pow(max(0.,dot(normal,normalize(light+v))),mix(9.,58.,metal));
 float rim=pow(1.-max(0.,dot(normal,v)),3.);
 vec3 base=color;
 // Original, low-frequency procedural mineral variation; no texture downloads.
 vec3 samplePos=ground>.5?world:local;
 float grain=.5+.5*sin(samplePos.x*11.7+sin(samplePos.z*7.1))*cos(samplePos.y*12.3+samplePos.z*9.2);
 float grainFade=1.-smoothstep(.10,.35,max(length(dFdx(samplePos)),length(dFdy(samplePos))));
  base*=mix(1.,mix(.90,1.06,grain*(1.-metal*.75)),grainFade);
 if(detailStrength>0. && opacity>=1.){vec2 uv=ground>.5?world.xz*.46:vec2(local.x+local.z*.57,local.y-local.z*.43)*.75;float layer=ground>.5?0.:metal>.55?1.:glow>.3?2.:3.;float d=texture(detailMap,vec3(uv,layer)).r-.5;base*=1.+d*detailStrength;}
 if(ground>.5){vec2 grid=abs(fract(world.xz*.65-.5)-.5)/max(fwidth(world.xz*.65),vec2(.001));float seam=1.-min(min(grid.x,grid.y),1.);base*=.91+.09*sin(world.x*5.3)*cos(world.z*5.7);base=mix(base,base*.57,seam*.65);float inlay=.5+.5*cos(world.x*.73+world.z*.73);base=mix(base,base*vec3(1.06,.99,.84),inlay*.25);base+=vec3(.05,.06,.09)*pow(max(0.,dot(normal,v)),3.);}
 float bounce=max(0.,dot(normal,normalize(vec3(.65,.40,-.75))));
 vec3 lit=base*(.32+.72*d)+base*vec3(.20,.28,.45)*bounce+vec3(.40,.61,1.)*rim*.16+vec3(1.,.87,.64)*spec*(.09+metal*.58)+color*glow;
 if(ground>.5&&lightingQuality>0.){float hero=1.-smoothstep(.20,.95,length(world.xz-contactActors.xy));float guardian=1.-smoothstep(.5,2.0,length(world.xz-contactActors.zw));lit*=1.-max(hero*.24,guardian*.35);}
  float fog=1.-exp(-length(eye-world)*.013);
 lit+=base*vec3(.08,.12,.18)*max(0.,normal.y);
 if(opacity<1.){vec3 q=normalize(local);float u=atan(q.z,q.x),vBand=abs(sin(q.y*12.));float threads=1.-smoothstep(.035,.13,abs(sin(u*6.)));float weave=(1.-smoothstep(.025,.12,vBand))*.35+threads*.20;lit=mix(lit,lit+color*.35,weave);}
 frag=vec4(mix(lit,vec3(.045,.075,.13),fog),opacity<1.?opacity*(.22+.78*rim):1.);
}`;
const palette={stone:[.28,.32,.36],slate:[.13,.18,.23],gold:[.72,.49,.22],silver:[.65,.71,.76],blue:[.085,.23,.43],cloth:[.07,.10,.24],cyan:[.15,.75,1],purple:[.60,.18,.92],dark:[.045,.065,.11],green:[.09,.28,.23],marble:[.35,.39,.48],ice:[.54,.86,1],violet:[.78,.48,.98],ivory:[1,.88,.58],deepGold:[.34,.23,.10],indigo:[.085,.15,.36]};
function program(gl,vertex=VERTEX,fragment=FRAGMENT){
  function compile(kind,code){const s=gl.createShader(kind);if(!s)throw Error('Arena shader allocation unavailable.');gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Arena shader could not compile.');}return s;}
  const a=compile(gl.VERTEX_SHADER,vertex);let b;try{b=compile(gl.FRAGMENT_SHADER,fragment);}catch(error){gl.deleteShader(a);throw error;}const p=gl.createProgram();if(!p){gl.deleteShader(a);gl.deleteShader(b);throw Error('Arena program allocation unavailable.');}gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error('Arena renderer could not start.');}return p;
}
function createRenderer(canvas,authored,ornaments,materialBytes){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('This game needs WebGL 2. Try Study Standard on this device.');
  const scope=createGpuScope(gl),metrics=createGpuPerformance(gl),frustum=createFrustum();const viewport=gl.getParameter(gl.MAX_VIEWPORT_DIMS),renderbuffer=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),limits={width:Math.min(viewport[0],renderbuffer),height:Math.min(viewport[1],renderbuffer)};let rigBatch=null,rigProgram=null,rigLighting=null,rigContacts=null;
  try{
  const p=scope.program(program(gl)),uniforms=Object.fromEntries(['model','normalModel','vp','eye','color','glow','metal','ground','opacity','instanced','lightingQuality','contactActors'].map(k=>[k,gl.getUniformLocation(p,k)]));
  assertGpuUpload(gl,'Arena shader setup');
  const detailMap=createMaterialDetail(gl,scope);detailMap.upload(materialBytes);
  const normalModel=new Float32Array(9);
  function mesh(data){
    let vao,vbo,ibo;try{vao=scope.vertexArray();vbo=scope.buffer();ibo=scope.buffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
    assertGpuUpload(gl,'Arena base mesh');return {vao,vbo,ibo,count:data.indices.length};}catch(error){scope.release(vao);scope.release(vbo);scope.release(ibo);throw error;}finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
  }
  const geometry={ball:sphere(),facet:sphere(5,8),column:pillar(),spike:pillar(.02,1,7),ring:ring(),floor:disc(),...authored,...createCelestialVisualMeshes(),...createRealismMeshes(),...ornaments,particle:sphere(5,8),low_ball:sphere(8,12),low_ring:ring(.09,6,24)};
  const shapes=Object.fromEntries(Object.entries(geometry).map(([id,data])=>[id,mesh(data)]));
  const lod=createActorLod(),stream=createDetailStream();let resident=null,failedDetail=null,actorLod='base';
  function releaseDetail(){rigBatch?.evictVariants('high_');for(const key of Object.keys(geometry)){if(!key.startsWith('high_'))continue;const m=shapes[key];if(m){if(boundVao===m.vao)boundVao=null;scope.release(m.vao);scope.release(m.vbo);scope.release(m.ibo);}delete shapes[key];delete geometry[key];}resident=null;}
  function syncDetail(wanted){stream.select(wanted);const next=stream.view();if(!wanted)failedDetail=null;if(next===resident||next&&next===failedDetail)return;if(resident)releaseDetail();if(!next)return;try{for(const [id,data] of Object.entries(next)){const key='high_'+id;shapes[key]=mesh(data);geometry[key]=data;}resident=next;}catch{releaseDetail();failedDetail=next;}}
  try{rigProgram=program(gl,RIG_VERTEX,rigFragment(FRAGMENT));rigBatch=createRigidBatchRenderer(gl,rigProgram,geometry,palette,metrics);rigLighting=gl.getUniformLocation(rigProgram,'lightingQuality');rigContacts=gl.getUniformLocation(rigProgram,'contactActors');}
  catch{if(rigProgram)gl.deleteProgram(rigProgram);rigProgram=null;}
  gl.enable(gl.DEPTH_TEST);
  let eye=[0,4,9],vp,quality='High',lastTime=0;const cameraAnchor=createCameraAnchor(),poses=createPoseBlend(),framing=createCameraFraming();let budget=getVisualBudget(quality);
  let boundVao=null,materialKey='';
  function bind(vao){if(boundVao!==vao){gl.bindVertexArray(vao);boundVao=vao;}}
  function material(color,glow,metal,ground,opacity){
    const key=[color,glow,metal,ground,opacity].join('|');
    if(key===materialKey)return;materialKey=key;
    gl.uniform3fv(uniforms.color,palette[color]||color);gl.uniform1f(uniforms.glow,glow);gl.uniform1f(uniforms.metal,metal);gl.uniform1f(uniforms.ground,ground);gl.uniform1f(uniforms.opacity,opacity);
  }
  let collected=null,actorBudget=null;
  function draw(shape,base,color,glow=0,metal=.2,ground=0,opacity=1){
    const variant=actorLod+'_'+shape;if(actorLod!=='base'&&shapes[variant])shape=variant;
    if(collected){const i=collected.length,c=i<commandPool.length?commandPool[i]:{};Object.assign(c,{shape,base,color,glow,metal,ground,opacity});if(i<192)commandPool[i]=c;collected.push(c);return;}
    const m=shapes[shape];gl.uniformMatrix4fv(uniforms.model,false,base);
    // Cofactor columns, divided by determinant, once per draw rather than per vertex.
    const a=base[0],b=base[1],c=base[2],d=base[4],e=base[5],f=base[6],g=base[8],h=base[9],i=base[10];
    normalModel.set([e*i-f*h,f*g-d*i,d*h-e*g,h*c-i*b,i*a-g*c,g*b-h*a,b*f-c*e,c*d-a*f,a*e-b*d]);
    const det=a*normalModel[0]+b*normalModel[1]+c*normalModel[2];if(Math.abs(det)<1e-14)return;
    for(let k=0;k<9;k++)normalModel[k]/=det;gl.uniformMatrix3fv(uniforms.normalModel,false,normalModel);
    material(color,glow,metal,ground,opacity);
    bind(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);metrics.draw(m.count);
  }
  function part(parent,shape,color,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,glow=0,metal=.2){draw(shape,multiply(parent,transform(x,y,z,sx,sy,sz,ry,rx,rz)),color,glow,metal);}
  const scenery=createArenaEnvironment();
  // Static, unobstructed scenery with identical material shares one instanced draw.
  const groups=new Map(),singles=[],batches=[],occluded=new WeakMap();
  for(const s of scenery){if(s.obstruction){singles.push(s);continue;}const x=s.m[12],z=s.m[14],sector=Math.hypot(x,z)<2?'center':Math.floor((Math.atan2(z,x)+Math.PI)*2/Math.PI);const key=[s.shape,s.color,s.glow,s.metal,s.ground,s.detail,sector].join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(s);}
  for(const list of groups.values()){
    if(list.length<2){singles.push(list[0]);continue;}
    const s=list[0],m=shapes[s.shape];let vao,buffer;
    try{vao=scope.vertexArray();buffer=scope.buffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibo);
    const matrices=new Float32Array(list.length*16);list.forEach((item,i)=>matrices.set(item.m,i*16));
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,matrices,gl.STATIC_DRAW);
    for(let i=0;i<4;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,64,i*16);gl.vertexAttribDivisor(2+i,1);}
    assertGpuUpload(gl,'Arena static instances');batches.push({s,m,vao,buffer,count:list.length,bounds:sceneryBounds(list,geometry)});
    }catch{scope.release(vao);scope.release(buffer);batches.push({s,fallback:list,bounds:sceneryBounds(list,geometry)});}
    finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
  }
  gl.bindVertexArray(null);
  // Preserve the original singles order; only merge adjacent pieces of the same pillar.
  // Compile the three detail variants once. All pieces in a pillar share its visibility.
  const orderedSingles=[];
  for(const prop of singles){
    const last=orderedSingles.at(-1);
    if(last&&last.obstruction===prop.obstruction)last.props.push(prop);
    else orderedSingles.push({obstruction:prop.obstruction,props:[prop]});
  }
  for(const group of orderedSingles){group.bounds=sceneryBounds(group.props,geometry);group.commands=[0,1,2].map(detail=>group.props.filter(p=>p.detail<=detail).map(p=>({shape:p.shape,base:p.m,color:p.color,glow:p.glow,metal:p.metal,ground:p.ground,opacity:1})));}
  const {hero,guardian}=createCharacterRenderer({draw,part,getBudget:()=>actorBudget||budget});
  function drawOrdered(commands,immutable=false,assetGroup=null){
    if(!commands.length)return;
    let drawn=false;
    if(rigBatch&&commands.length>1){
      try{drawn=rigBatch.draw(commands,vp,eye,{immutable,assetGroup});}catch{rigBatch.dispose();rigBatch=null;rigProgram=null;}
      // Rebind the original pipeline even after a failed batch allocation.
      gl.useProgram(p);gl.bindVertexArray(null);boundVao=null;materialKey='';gl.uniform1i(uniforms.instanced,0);
    }
    if(!drawn)for(const c of commands)draw(c.shape,c.base,c.color,c.glow,c.metal,c.ground,c.opacity);
  }
  // One reusable capture buffer; bound opaque batches so variable visual counts
  // cannot grow GPU layouts without limit. No transparent passes enter this path.
  const actorCommands=[],commandPool=[];
  function captureOpaque(renderGroup,assetGroup=null,level='base'){
    actorLod=level;actorBudget=level==='low'?{...budget,detail:0}:null;
    try{
    if(!rigBatch){renderGroup();return;}
    actorCommands.length=0;collected=actorCommands;try{renderGroup();}finally{collected=null;}
    for(let i=0;i<actorCommands.length;i+=96)drawOrdered(i===0&&actorCommands.length<=96?actorCommands:actorCommands.slice(i,i+96),false,assetGroup);
    actorCommands.length=0;
    }finally{actorLod='base';actorBudget=null;}
  }
  // Same mesh and same material for all ambient particles: reuse the original
  // ball geometry and stream only model transforms, not duplicate vertices.
  const particleMatrices=new Float32Array(38*16);
  let particleBatch=null;
  {
    const m=shapes.particle;let vao,buffer;
    try{vao=scope.vertexArray();buffer=scope.buffer();
      gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);
      for(const [location,offset] of [[0,0],[1,12]]){gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,3,gl.FLOAT,false,24,offset);}
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibo);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,particleMatrices.byteLength,gl.DYNAMIC_DRAW);
      for(let i=0;i<4;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,64,i*16);gl.vertexAttribDivisor(2+i,1);}
      assertGpuUpload(gl,'Arena particle instances');particleBatch={vao,buffer,m};
    }catch{scope.release(vao);scope.release(buffer);}
    finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
  }
  function renderParticles(t,count){
    if(!count)return;
    for(let i=0;i<count;i++){const a=i*2.399+t*.08,r=5+(i%5)*1.3,model=transform(Math.sin(a)*r,.7+(i%7)*.47+Math.sin(t+i)*.2,Math.cos(a)*r,.035,.045,.035);
      if(particleBatch)particleMatrices.set(model,i*16);else draw('particle',model,'cyan',.8);
    }
    if(!particleBatch)return;
    gl.uniform1i(uniforms.instanced,1);material('cyan',.8,.2,0,1);bind(particleBatch.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,particleBatch.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,particleMatrices,0,count*16);
    gl.drawElementsInstanced(gl.TRIANGLES,particleBatch.m.count,gl.UNSIGNED_SHORT,0,count);metrics.draw(particleBatch.m.count,count);
    gl.uniform1i(uniforms.instanced,0);
  }
  function render(world,settings){
    quality=settings.quality;budget=getVisualBudget(quality);syncDetail(quality==='High'||quality==='Ultra');detailMap.setEnabled(quality==='High'||quality==='Ultra');
    const {w,h}=renderSize(canvas.clientWidth,canvas.clientHeight,window.devicePixelRatio,quality,settings.resolutionScale,limits);
    metrics.begin();rigBatch?.beginFrame();try{
    world=poses.update(world,world.t-lastTime);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const {player,boss,t,camera}=world;
    const elapsed=t-lastTime,anchor=cameraAnchor.update(player,elapsed,world.reducedMotion);lastTime=t;
    framing.prepare(elapsed,world.reducedMotion);
    const placement=cameraPlacement(camera,anchor,boss,canvas.clientWidth<canvas.clientHeight,framing);eye=placement.eye;const target=placement.target;
    vp=viewProjection(eye,[target.x,1.55,target.z],w/h);frustum.update(vp);
    gl.viewport(0,0,w,h);gl.clearColor(.045,.075,.13,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p);boundVao=null;materialKey='';gl.uniform1i(uniforms.instanced,0);gl.uniformMatrix4fv(uniforms.vp,false,vp);gl.uniform3fv(uniforms.eye,eye);detailMap.bind(p,budget.materialStrength);gl.uniform1f(uniforms.lightingQuality,budget.lighting);gl.uniform4f(uniforms.contactActors,player.x,player.z,boss.x,boss.z);
    if(rigBatch&&rigProgram){rigBatch.setQuality(quality);gl.useProgram(rigProgram);detailMap.bind(rigProgram,budget.materialStrength);gl.uniform1f(rigLighting,budget.lighting);gl.uniform4f(rigContacts,player.x,player.z,boss.x,boss.z);gl.useProgram(p);}
    
    
    // Clear color is the entire exterior backdrop: no sky mesh or outside scenery.
    for(const b of batches){if(b.s.detail>budget.detail)continue;if(!frustum.visible(b.bounds)){metrics.cull(b.count||b.fallback.length);continue;}
      if(b.fallback){gl.uniform1i(uniforms.instanced,0);for(const s of b.fallback)draw(s.shape,s.m,s.color,s.glow,s.metal,s.ground);continue;}
      gl.uniform1i(uniforms.instanced,1);material(b.s.color,b.s.glow,b.s.metal,b.s.ground,1);bind(b.vao);gl.drawElementsInstanced(gl.TRIANGLES,b.m.count,gl.UNSIGNED_SHORT,0,b.count);metrics.draw(b.m.count,b.count);
    }gl.uniform1i(uniforms.instanced,0);
    const viewEye={x:eye[0],z:eye[2]};
    for(const group of orderedSingles){
      if(!frustum.visible(group.bounds)){metrics.cull(group.props.length);continue;}
      const o=group.obstruction;
      if(o){const radius=(o.radius||1.25)*(occluded.get(o)?1.18:1);const hide=sceneryObstructsView(o,viewEye,player,radius)||sceneryObstructsView(o,viewEye,target,radius)||(camera.mode==='guardian'&&sceneryObstructsView(o,viewEye,boss,radius));occluded.set(o,hide);if(hide)continue;}
      drawOrdered(group.commands[budget.detail],true,'environment');
    }
    const activeKeys=new Set(['hero','guardian']);for(const f of world.summons||[])activeKeys.add(f.id??f);lod.begin(activeKeys);
    const guardianLod=lod.choose('guardian',boss,eye,h,quality,4.2),heroLod=lod.choose('hero',player,eye,h,quality,2.2);
    captureOpaque(()=>guardian(boss,t,!settings.eligible,world),null,guardianLod);
    captureOpaque(()=>hero(player,t,world),null,heroLod);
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
    for(const f of world.summons||[]){const level=lod.choose(f.id??f,f,eye,h,quality,1.8);captureOpaque(()=>renderFamiliar(f,t,{part,reducedMotion:world.reducedMotion,cameraYaw:camera.orbit,detail:level==='low'?0:budget.detail}),null,level);}
    captureOpaque(()=>{
    if(world.specialWarning){const w=world.specialWarning;draw('crystal',transform(w.x,4.6,w.z,.21,.33,.21),w.id==='convergence'?'gold':'purple',1.2);}
    renderRadiance({world,draw,detail:budget.detail});
    });
    if(!world.reducedMotion)renderParticles(t,budget.particles);
    // Translucent magical domes after the opaque scene. No ground expansion.
    const domes=[];
    if(showAegis&&aegis.active)domes.push({x:boss.x,y:2.15,z:boss.z,sx:2.0,sy:2.25,sz:1.9,color:'violet',glow:aegis.flash>0?.95:.36,alpha:aegis.flash>0?.50:.26});
    if(world.barrier>0)domes.push({x:player.x,y:1.12,z:player.z,sx:1.05,sy:1.12,sz:1.05,color:'cyan',glow:world.blockedFlash>0?1.15:.42,alpha:world.blockedFlash>0?.58:.29});
    if(domes.length){
      const distance=d=>Math.hypot(d.x-eye[0],d.y-eye[1],d.z-eye[2]);domes.sort((a,b)=>distance(b)-distance(a));
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      try{for(const d of domes)draw('ball',transform(d.x,d.y,d.z,d.sx,d.sy,d.sz),d.color,d.glow,.12,0,d.alpha);}
      finally{gl.depthMask(true);gl.disable(gl.BLEND);}
    }
    }finally{metrics.end({width:w,height:h,quality,layoutBytes:rigBatch?.cacheBytes()??0,meshBytes:Object.values(geometry).reduce((n,g)=>n+g.vertices.byteLength+g.indices.byteLength,0),materialBytes:detailMap.residentBytes(),detailResident:Boolean(resident)});}
  }
  let closed=false;
  return {render,performance:metrics.view,useMaterialDetail(bytes){if(!closed)detailMap.upload(bytes);},useOrnamentMeshes(next){if(!closed)Object.assign(geometry,next);},useAuthoredMeshes(next){if(!closed)Object.assign(geometry,next);},dispose({lost=false}={}){if(closed)return;closed=true;stream.dispose();metrics.dispose(lost);rigBatch?.dispose({lost});rigBatch=null;commandPool.length=0;actorCommands.length=0;scope.dispose({lost});}};
  }catch(error){metrics.dispose();rigBatch?.dispose();scope.dispose();throw error;}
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
 const restore=()=>{if(disposed||!lost)return;try{renderer=createRenderer(canvas,authored,ornaments,materialBytes);lost=false;onContext(false);}catch(e){onLost(e instanceof Error?e.message:'Arena graphics could not recover.');}};
 canvas.addEventListener('webglcontextlost',lose);canvas.addEventListener('webglcontextrestored',restore);
 return {performance:()=>renderer?.performance()??null,render(world,settings){if(!lost&&!disposed)renderer?.render(world,settings);},dispose(){if(disposed)return;disposed=true;assetAbort.abort();canvas.removeEventListener('webglcontextlost',lose);canvas.removeEventListener('webglcontextrestored',restore);renderer?.dispose({lost});renderer=null;authored=null;ornaments=null;materialBytes=null;}};
}
