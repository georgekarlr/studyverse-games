import {multiply,transform,viewProjection,sphere,pillar,ring,disc} from './math3d.js';
import {sceneryObstructsView} from './arena-motion.js';
import {createCameraAnchor} from './arena-ux.js';
import {cameraPlacement,createCameraFraming} from './arena-camera.js';
import {createPoseBlend,getVisualBudget,renderSize} from './arena-art.js';
import {createAuthoredMeshes} from './arena-assets.js';
import {renderFamiliar} from './arena-familiar-models.js';
import {createCelestialVisualMeshes,decorateTemplePillar} from './arena-celestial-visuals.js';
import {createCharacterRenderer} from './arena-characters.js';
import {renderRadiance} from './arena-radiance.js';
import {loadRigidMeshLibrary} from './arena-mesh-library.js';
import {RIG_VERTEX,rigFragment,createRigidBatchRenderer} from './arena-rigid-batch.js';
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
out vec3 world,n,local;
void main(){mat4 m=instanced?mat4(inst0,inst1,inst2,inst3):model;vec4 w=m*vec4(pos,1.);world=w.xyz;local=pos;n=normalize(transpose(inverse(mat3(m)))*norm);gl_Position=vp*w;}`;
const FRAGMENT=`#version 300 es
precision highp float;
in vec3 world,n,local;
uniform vec3 eye,color;
uniform float glow,metal,ground,opacity;
out vec4 frag;
void main(){
 vec3 normal=normalize(n),light=normalize(vec3(-.5,1.,.65)),v=normalize(eye-world);
 float d=max(0.,dot(normal,light)),spec=pow(max(0.,dot(normal,normalize(light+v))),mix(16.,72.,metal));
 float rim=pow(1.-max(0.,dot(normal,v)),3.);
 vec3 base=color;
 // Original, low-frequency procedural mineral variation; no texture downloads.
 vec3 samplePos=ground>.5?world:local;
 float grain=.5+.5*sin(samplePos.x*11.7+sin(samplePos.z*7.1))*cos(samplePos.y*12.3+samplePos.z*9.2);
 base*=mix(.90,1.06,grain*(1.-metal*.75));
 if(ground>.5){vec2 grid=abs(fract(world.xz*.65-.5)-.5)/max(fwidth(world.xz*.65),vec2(.001));float seam=1.-min(min(grid.x,grid.y),1.);base*=.91+.09*sin(world.x*5.3)*cos(world.z*5.7);base=mix(base,base*.57,seam*.65);float inlay=.5+.5*cos(world.x*.73+world.z*.73);base=mix(base,base*vec3(1.06,.99,.84),inlay*.25);base+=vec3(.05,.06,.09)*pow(max(0.,dot(normal,v)),3.);}
 float bounce=max(0.,dot(normal,normalize(vec3(.65,.40,-.75))));
 vec3 lit=base*(.35+.68*d)+base*vec3(.20,.28,.45)*bounce+vec3(.40,.61,1.)*rim*.24+vec3(1.,.87,.64)*spec*(.13+metal*.61)+color*glow;
 float fog=1.-exp(-length(eye-world)*.018);
 lit+=base*vec3(.08,.12,.18)*max(0.,normal.y);
 if(opacity<1.){vec3 q=normalize(local);float u=atan(q.z,q.x),vBand=abs(sin(q.y*12.));float threads=1.-smoothstep(.035,.13,abs(sin(u*6.)));float weave=(1.-smoothstep(.025,.12,vBand))*.35+threads*.20;lit=mix(lit,lit+color*.35,weave);}
 frag=vec4(mix(lit,vec3(.045,.075,.13),fog),opacity<1.?opacity*(.22+.78*rim):1.);
}`;
const palette={stone:[.22,.27,.36],slate:[.11,.16,.25],gold:[.82,.56,.23],silver:[.61,.72,.84],blue:[.07,.29,.68],cloth:[.07,.10,.24],cyan:[.15,.75,1],purple:[.60,.18,.92],dark:[.045,.065,.11],green:[.09,.28,.23],marble:[.35,.39,.48],ice:[.54,.86,1],violet:[.78,.48,.98],ivory:[1,.88,.58],deepGold:[.34,.23,.10],indigo:[.085,.15,.36]};
function program(gl,vertex=VERTEX,fragment=FRAGMENT){
  function compile(kind,code){const s=gl.createShader(kind);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Arena shader could not compile: '+msg);}return s;}
  const a=compile(gl.VERTEX_SHADER,vertex);let b;try{b=compile(gl.FRAGMENT_SHADER,fragment);}catch(error){gl.deleteShader(a);throw error;}const p=gl.createProgram();gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error('Arena renderer could not start.');}return p;
}
function createRenderer(canvas,authored){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('This game needs WebGL 2. Try Study Standard on this device.');
  const p=program(gl),uniforms=Object.fromEntries(['model','vp','eye','color','glow','metal','ground','opacity','instanced'].map(k=>[k,gl.getUniformLocation(p,k)]));
  function mesh(data){
    const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
    gl.bindVertexArray(null);return {vao,vbo,ibo,count:data.indices.length};
  }
  const geometry={ball:sphere(),facet:sphere(5,8),column:pillar(),spike:pillar(.02,1,7),ring:ring(),floor:disc(),...authored,...createCelestialVisualMeshes()};
  const shapes=Object.fromEntries(Object.entries(geometry).map(([id,data])=>[id,mesh(data)]));
  let rigBatch=null,rigProgram=null;
  try{rigProgram=program(gl,RIG_VERTEX,rigFragment(FRAGMENT));rigBatch=createRigidBatchRenderer(gl,rigProgram,geometry,palette);}
  catch{if(rigProgram)gl.deleteProgram(rigProgram);}
  gl.enable(gl.DEPTH_TEST);
  let eye=[0,4,9],vp,quality='High',lastTime=0;const cameraAnchor=createCameraAnchor(),poses=createPoseBlend(),framing=createCameraFraming();let budget=getVisualBudget(quality);
  let boundVao=null,materialKey='';
  function bind(vao){if(boundVao!==vao){gl.bindVertexArray(vao);boundVao=vao;}}
  function material(color,glow,metal,ground,opacity){
    const key=[color,glow,metal,ground,opacity].join('|');
    if(key===materialKey)return;materialKey=key;
    gl.uniform3fv(uniforms.color,palette[color]||color);gl.uniform1f(uniforms.glow,glow);gl.uniform1f(uniforms.metal,metal);gl.uniform1f(uniforms.ground,ground);gl.uniform1f(uniforms.opacity,opacity);
  }
  let collected=null;
  function draw(shape,base,color,glow=0,metal=.2,ground=0,opacity=1){
    if(collected){collected.push({shape,base,color,glow,metal,ground,opacity});return;}
    const m=shapes[shape];gl.uniformMatrix4fv(uniforms.model,false,base);material(color,glow,metal,ground,opacity);
    bind(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);
  }
  function part(parent,shape,color,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,glow=0,metal=.2){draw(shape,multiply(parent,transform(x,y,z,sx,sy,sz,ry,rx,rz)),color,glow,metal);}
  const scenery=[];let obstruction=null;
  function prop(shape,color,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,glow=0,metal=.2,ground=0,detail=0){scenery.push({shape,color,m:transform(x,y,z,sx,sy,sz,ry,rx,rz),glow,metal,ground,obstruction,detail});}
  prop('plinth','slate',0,-.73,0,14.4,.70,14.4,0,0,0,0,.18);
  prop('floor','stone',0,0,0,13,1,13,0,0,0,0,.1,1);
  for(const radius of [3.8,7,10.9,12.4])prop('ring','gold',0,.04,0,radius,.15,radius,0,0,0,.12);
  // Inlaid compass motifs and perimeter bases, all within the existing scene.
  for(let i=0;i<12;i++){const a=i*Math.PI/6,x=Math.cos(a)*8.6,z=Math.sin(a)*8.6;prop('facet','gold',x,.055,z,.16,.035,.46,-a,0,0,.06,.6,0,1);}
  for(let i=0;i<16;i++){
    const a=(i+.5)*Math.PI/8,x=12.15*Math.cos(a),z=12.15*Math.sin(a),h=i%2?2.1:3.1;
    obstruction={x,z};
    prop('column','slate',x,h/2,z,.58,h/2,.58,a);prop('ring','gold',x,.35,z,.72,.15,.72);prop('ring','gold',x,h,z,.69,.12,.69);
    prop('crystal','cyan',x,h+.5,z,.23,.55,.23,a,0,0,.75,.6);
    prop('plinth','stone',x,.13,z,.88,.13,.88,a,0,0,0,.25,0,1);
    prop('ring','silver',x,h*.52,z,.59,.18,.59,0,0,0,.03,.7,0,2);
    decorateTemplePillar(prop,{x,z,h,a,index:i});
    obstruction=null;prop('floor','dark',x,.016,z,.9,1,.9);
  }
  // Static, unobstructed scenery with identical material shares one instanced draw.
  const groups=new Map(),singles=[],batches=[],occluded=new WeakMap();
  for(const s of scenery){if(s.obstruction){singles.push(s);continue;}const key=[s.shape,s.color,s.glow,s.metal,s.ground,s.detail].join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(s);}
  for(const list of groups.values()){
    if(list.length<2){singles.push(list[0]);continue;}
    const s=list[0],m=shapes[s.shape],vao=gl.createVertexArray(),buffer=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,m.vbo);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ibo);
    const matrices=new Float32Array(list.length*16);list.forEach((item,i)=>matrices.set(item.m,i*16));
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,matrices,gl.STATIC_DRAW);
    for(let i=0;i<4;i++){gl.enableVertexAttribArray(2+i);gl.vertexAttribPointer(2+i,4,gl.FLOAT,false,64,i*16);gl.vertexAttribDivisor(2+i,1);}
    batches.push({s,m,vao,buffer,count:list.length});
  }
  gl.bindVertexArray(null);
  const {hero,guardian}=createCharacterRenderer({draw,part,getBudget:()=>budget});
  function drawActor(renderActor){
    if(!rigBatch){renderActor();return;}
    const commands=[];collected=commands;try{renderActor();}finally{collected=null;}
    let drawn=false;
    try{drawn=rigBatch.draw(commands,vp,eye);}catch{rigBatch.dispose();rigBatch=null;}
    // Rebind the original pipeline even after a failed batch allocation.
    gl.useProgram(p);gl.bindVertexArray(null);boundVao=null;materialKey='';gl.uniform1i(uniforms.instanced,0);
    if(!drawn)for(const c of commands)draw(c.shape,c.base,c.color,c.glow,c.metal,c.ground,c.opacity);
  }
  function render(world,settings){
    quality=settings.quality;budget=getVisualBudget(quality);
    const {w,h}=renderSize(canvas.clientWidth,canvas.clientHeight,window.devicePixelRatio,quality);
    world=poses.update(world,world.t-lastTime);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const {player,boss,t,camera}=world;
    const elapsed=t-lastTime,anchor=cameraAnchor.update(player,elapsed,world.reducedMotion);lastTime=t;
    framing.prepare(elapsed,world.reducedMotion);
    const placement=cameraPlacement(camera,anchor,boss,canvas.clientWidth<canvas.clientHeight,framing);eye=placement.eye;const target=placement.target;
    vp=viewProjection(eye,[target.x,1.55,target.z],w/h);
    gl.viewport(0,0,w,h);gl.clearColor(.045,.075,.13,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p);boundVao=null;materialKey='';gl.uniform1i(uniforms.instanced,0);gl.uniformMatrix4fv(uniforms.vp,false,vp);gl.uniform3fv(uniforms.eye,eye);
    // Clear color is the entire exterior backdrop: no sky mesh or outside scenery.
    gl.uniform1i(uniforms.instanced,1);for(const b of batches){if(b.s.detail>budget.detail)continue;material(b.s.color,b.s.glow,b.s.metal,b.s.ground,1);bind(b.vao);gl.drawElementsInstanced(gl.TRIANGLES,b.m.count,gl.UNSIGNED_SHORT,0,b.count);}gl.uniform1i(uniforms.instanced,0);
    const frameOcclusion=new Map(),viewEye={x:eye[0],z:eye[2]};
    for(const s of singles){if(s.detail>budget.detail)continue;if(s.obstruction){const o=s.obstruction;if(!frameOcclusion.has(o)){const radius=(o.radius||1.25)*(occluded.get(o)?1.18:1);const hide=sceneryObstructsView(o,viewEye,player,radius)||sceneryObstructsView(o,viewEye,target,radius)||(camera.mode==='guardian'&&sceneryObstructsView(o,viewEye,boss,radius));occluded.set(o,hide);frameOcclusion.set(o,hide);}if(frameOcclusion.get(o))continue;}draw(s.shape,s.m,s.color,s.glow,s.metal,s.ground);}
    drawActor(()=>guardian(boss,t,!settings.eligible,world));
    drawActor(()=>hero(player,t,world));
    const ga=world.guardianAction,magicColor=world.phase===3?'gold':world.phase===2?'violet':[1,.38,.08],magicAccent=world.phase===3?'ivory':world.phase===2?'ice':[1,.85,.30];
    if(ga?.kind==='orb_warning'){draw('ball',transform(boss.x+Math.sin(boss.heading)*1.05,2.6,boss.z+Math.cos(boss.heading)*1.05,.22+ga.progress*.22,.32,.22+ga.progress*.22),magicColor,1.25);
      if(ga.target)draw('facet',transform(ga.target.x,1.9,ga.target.z,.12,.22,.12),ga.locked?[1,.32,.08]:[1,.75,.24],1.1);
    }
    for(const p of world.projectiles||[]){draw('ball',transform(p.x,1.15,p.z,.38,.38,.38),magicColor,1.25);draw('ball',transform(p.x,1.15,p.z,.19,.19,.19),magicAccent,1.4);}
    if(ga?.kind==='smash_warning'||ga?.kind==='smash_effect'){const brightness=ga.kind==='smash_warning'?.6+ga.progress:1.5*(1-ga.progress);for(const side of [-1,1])draw('facet',transform(boss.x+side*1.1*Math.cos(boss.heading),2.55,boss.z-side*1.1*Math.sin(boss.heading),.24,.32,.24),magicColor,brightness);}
    const aegis=world.guardianAegis,showAegis=Boolean(aegis)&&settings.phase!=='victory';
    // Charging crystals remain above the guardian, never on the floor.
    if(showAegis&&!aegis.active){const count=world.reducedMotion?2:3;for(let i=0;i<count;i++){const a=i*2*Math.PI/count+(world.reducedMotion?0:t*.65),r=1.05-.32*aegis.progress;draw('crystal',transform(boss.x+Math.cos(a)*r,4.25,boss.z+Math.sin(a)*r,.10,.17+.14*aegis.progress,.10,a),'ivory',.20+.45*aegis.progress);}}
    for(const f of world.summons||[])renderFamiliar(f,t,{part,reducedMotion:world.reducedMotion,cameraYaw:camera.orbit,detail:budget.detail});
    if(world.specialWarning){const w=world.specialWarning;draw('crystal',transform(w.x,4.6,w.z,.21,.33,.21),w.id==='convergence'?'gold':'purple',1.2);}
    renderRadiance({world,draw,detail:budget.detail});
    if(!world.reducedMotion)for(let i=0;i<budget.particles;i++){const a=i*2.399+t*.08,r=5+(i%5)*1.3;draw('ball',transform(Math.sin(a)*r,.7+(i%7)*.47+Math.sin(t+i)*.2,Math.cos(a)*r,.035,.045,.035),'cyan',.8);}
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
  }
  return {render,useAuthoredMeshes(next){Object.assign(geometry,next);},dispose(){rigBatch?.dispose();for(const b of batches){gl.deleteVertexArray(b.vao);gl.deleteBuffer(b.buffer);}for(const m of Object.values(shapes)){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.vbo);gl.deleteBuffer(m.ibo);}gl.deleteProgram(p);}};
}

// Context restoration rebuilds all GPU resources; study state remains outside the renderer.
export function createScene(canvas,onLost,onContext=()=>{}){
 let authored=createAuthoredMeshes(),renderer=createRenderer(canvas,authored),disposed=false,lost=false;
 const assetAbort=new AbortController();
 // Start immediately with exact procedural geometry; validated equivalent assets feed future layouts and restoration.
 void loadRigidMeshLibrary(authored,assetAbort.signal).then(meshes=>{if(!disposed&&meshes){authored=meshes;renderer?.useAuthoredMeshes(meshes);}}).catch(()=>{});
 const lose=e=>{e.preventDefault();if(disposed||lost)return;lost=true;renderer=null;onContext(true);};
 const restore=()=>{if(disposed||!lost)return;try{renderer=createRenderer(canvas,authored);lost=false;onContext(false);}catch(e){onLost(e instanceof Error?e.message:'Arena graphics could not recover.');}};
 canvas.addEventListener('webglcontextlost',lose);canvas.addEventListener('webglcontextrestored',restore);
 return {render(world,settings){if(!lost&&!disposed)renderer?.render(world,settings);},dispose(){if(disposed)return;disposed=true;assetAbort.abort();canvas.removeEventListener('webglcontextlost',lose);canvas.removeEventListener('webglcontextrestored',restore);renderer?.dispose();renderer=null;}};
}
