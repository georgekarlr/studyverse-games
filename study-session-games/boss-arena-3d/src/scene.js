import {multiply,transform,viewProjection,sphere,pillar,ring,disc} from './math3d.js';
import {sceneryObstructsView} from './arena-motion.js';
import {createCameraAnchor} from './arena-ux.js';
import {cameraPlacement,createCameraFraming} from './arena-camera.js';
import {createPoseBlend,getVisualBudget,renderSize} from './arena-art.js';
import {locomotionPose,childJoint} from './arena-rig.js';
import {PLAYER_COMBO,playerCastPose} from './arena-combo.js';
import {createAuthoredMeshes} from './arena-assets.js';
import {renderFamiliar} from './arena-familiar-models.js';
import {createCelestialVisualMeshes,renderCastFocus,renderHeroMantle,decorateTemplePillar} from './arena-celestial-visuals.js';
import {heroMaterials,renderHeroDetails,guardianMaterials,renderGuardianPhase} from './arena-character-style.js';
import {createSanctumMeshes,buildSanctum,renderSanctumAtmosphere} from './arena-sanctum.js';
import {renderRadiance} from './arena-radiance.js';
import {heroMobilityPose,guardianMobilityPose} from './arena-mobility-visuals.js';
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
uniform float glow,metal,ground,opacity,phaseTint;
out vec4 frag;
void main(){
 if(ground<-.5){vec3 dir=normalize(local);float h=clamp(dir.y*.85+.18,0.,1.);vec3 sky=mix(vec3(.115,.16,.26),vec3(.025,.035,.09),h);float ribbon=(dir.y-.12+sin(dir.x*6.)*.13)*6.;float band=exp(-ribbon*ribbon);sky+=mix(vec3(.08,.045,.12),vec3(.13,.085,.027),phaseTint)*band;vec3 cell=floor(dir*145.);float star=step(.996,fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453));sky+=vec3(.42,.48,.62)*star*smoothstep(.0,.5,dir.y);frag=vec4(sky,1.);return;}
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
const palette={stone:[.22,.27,.36],slate:[.11,.16,.25],gold:[.82,.56,.23],silver:[.61,.72,.84],blue:[.07,.29,.68],cloth:[.07,.10,.24],cyan:[.15,.75,1],purple:[.60,.18,.92],dark:[.045,.065,.11],green:[.09,.28,.23],marble:[.35,.39,.48],ice:[.54,.86,1],violet:[.78,.48,.98],ivory:[1,.88,.58],deepGold:[.34,.23,.10],indigo:[.085,.15,.36],mountain:[.22,.27,.39],foliage:[.13,.34,.33],water:[.24,.60,.86],mist:[.32,.40,.53]};
function program(gl){
  function compile(kind,code){const s=gl.createShader(kind);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Arena shader could not compile: '+msg);}return s;}
  const a=compile(gl.VERTEX_SHADER,VERTEX),b=compile(gl.FRAGMENT_SHADER,FRAGMENT),p=gl.createProgram();gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error('Arena renderer could not start.');}return p;
}
function createRenderer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
  if(!gl)throw Error('This game needs WebGL 2. Try Study Standard on this device.');
  const p=program(gl),uniforms=Object.fromEntries(['model','vp','eye','color','glow','metal','ground','opacity','instanced','phaseTint'].map(k=>[k,gl.getUniformLocation(p,k)]));
  function mesh(data){
    const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
    gl.bindVertexArray(null);return {vao,vbo,ibo,count:data.indices.length};
  }
  const shapes={ball:mesh(sphere()),facet:mesh(sphere(5,8)),column:mesh(pillar()),spike:mesh(pillar(.02,1,7)),ring:mesh(ring()),floor:mesh(disc())};
  for(const [id,data] of Object.entries({...createAuthoredMeshes(),...createCelestialVisualMeshes(),...createSanctumMeshes()}))shapes[id]=mesh(data);
  gl.enable(gl.DEPTH_TEST);
  let eye=[0,4,9],vp,quality='High',lastTime=0;const cameraAnchor=createCameraAnchor(),poses=createPoseBlend(),framing=createCameraFraming();let budget=getVisualBudget(quality);
  let boundVao=null,materialKey='';
  function bind(vao){if(boundVao!==vao){gl.bindVertexArray(vao);boundVao=vao;}}
  function material(color,glow,metal,ground,opacity){
    const key=[color,glow,metal,ground,opacity].join('|');
    if(key===materialKey)return;materialKey=key;
    gl.uniform3fv(uniforms.color,palette[color]||color);gl.uniform1f(uniforms.glow,glow);gl.uniform1f(uniforms.metal,metal);gl.uniform1f(uniforms.ground,ground);gl.uniform1f(uniforms.opacity,opacity);
  }
  function draw(shape,base,color,glow=0,metal=.2,ground=0,opacity=1){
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
  buildSanctum((shape,color,x,y,z,...args)=>{const nearArch=Math.hypot(x,z)<19&&['sanctumArch','column','plinth'].includes(shape);obstruction=nearArch?{x,z,radius:shape==='sanctumArch'?3.2:.85}:null;prop(shape,color,x,y,z,...args);obstruction=null;});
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
  function hero(actor,t,animation){
    const gaitOptions={reducedMotion:animation.reducedMotion,gaitPhase:animation.heroGaitPhase};
    const pose=locomotionPose(t,animation.moving,-1,gaitOptions),sway=pose.arm,bob=pose.bob+pose.breath*.2;
    const swing=animation.swing,cast=animation.castPose||playerCastPose(swing?.index,swing?.progress,gaitOptions),action=cast.energy;
    const ascended=animation.awaken>0,m=heroMaterials(ascended),color=ascended?'gold':PLAYER_COMBO[swing?.index]?.color||'cyan';
    const mobility=heroMobilityPose(animation);
    const root=transform(actor.x,bob+cast.lift+mobility.lift,actor.z,1,1,1,actor.heading+cast.yaw+pose.twist,cast.lean+mobility.lean,cast.roll);
    // Stable contact shadow stays on the floor when the character animates.
    draw('floor',transform(actor.x,.015,actor.z,.53,1,.42,actor.heading),'dark');
    // Layered silhouette, articulated legs and arms with armor plates.
    part(root,'ball',m.soft,0,1.03,0,.29,.55,.20);
    part(root,'chest',m.plate,0,1.36,.015,.37,.36,.25,0,0,0,ascended?.22:0,.62);
    part(root,'ball','gold',0,1.34,.22,.25,.22,.08,0,0,0,.03,.75);
    part(root,'facet',ascended?'gold':'cyan',0,1.42,.30,.085,.12,.045,0,0,0,ascended?1.4:.9,.5);
    renderHeroDetails(root,{part,detail:budget.detail,ascended,t,reducedMotion:animation.reducedMotion,cast});
    part(root,'ball','gold',0,.93,0,.29,.075,.22,0,0,0,0,.7);
    renderHeroMantle(root,{part,detail:budget.detail,cast,sway,ascended,reducedMotion:animation.reducedMotion});
    if(budget.detail){part(root,'facet','silver',0,1.16,.21,.22,.12,.07,0,0,0,0,.7);part(root,'ring','gold',0,1.53,0,.26,.15,.26,0,0,0,.04,.7);}
    if(budget.detail>1){part(root,'facet','gold',0,.91,.25,.09,.11,.05,0,0,0,.1,.8);part(root,'facet','cyan',0,1.94,.21,.045,.055,.04,0,0,0,.55);}
    for(const side of [-1,1]){
      const gait=locomotionPose(t,animation.moving,side,gaitOptions);
      const casting=side===1&&(swing||action>.02);
      const shoulder=childJoint(root,{x:side*.37,y:1.49,ry:casting?cast.armYaw:0,rx:gait.arm*(1-action*.75)+(casting?cast.armPitch:cast.offArm)+mobility.arm,rz:side*.20+(casting?cast.armRoll:cast.roll*.5)});
      const elbow=childJoint(shoulder,{y:-.34,rx:gait.elbow*(1-action*.5)+(casting?cast.elbow:0)});
      part(shoulder,'shoulder',m.helm,0,0,0,.21,.19,.24,0,0,0,0,.74);
      if(budget.detail)part(shoulder,'shoulder',ascended?'gold':'blue',side*.06,.035,.015,.145,.12,.17,0,0,side*.12,.04,.65);
      part(shoulder,'ball',m.plate,0,-.27,0,.12,.24,.12,0,0,0,0,.5);
      part(elbow,'greave',m.trim,0,-.13,0,.14,.18,.13,0,0,0,0,.75);
      part(elbow,'ball',m.core,0,-.25,.035,.09,.09,.09,0,0,0,action>0?.9:.15);
      const hand=childJoint(elbow,{y:-.31,rx:-cast.elbow*.22});part(hand,'facet',m.helm,0,-.04,.01,.10,.105,.09,0,0,0,.02,.65);
      if(budget.detail)part(hand,'facet',m.trim,-side*.085,-.015,.035,.045,.065,.044,0,0,side*.22,.02,.65);
      if(swing&&casting)renderCastFocus(elbow,swing,cast,color,{part,detail:budget.detail,reducedMotion:animation.reducedMotion});
      const hip=childJoint(root,{x:side*.15,y:.82,rx:gait.hip*(1-action*.6)+side*cast.hip});
      const knee=childJoint(hip,{y:-.39,rx:gait.knee*(1-action*.5)+cast.knee+mobility.knee});
      part(hip,'ball',m.soft,0,-.19,0,.13,.28,.14);
      part(knee,'ball','silver',0,0,.035,.155,.15,.14,0,0,0,0,.65);
      part(knee,'greave',m.plate,0,-.18,0,.12,.24,.12,0,0,0,0,.5);
      const foot=childJoint(knee,{y:-.34,z:.06,rx:gait.ankle});part(foot,'greave',m.trim,0,0,.02,.135,.12,.20,0,0,0,0,.72);
      if(budget.detail){part(shoulder,'facet','gold',side*.12,.08,.08,.10,.12,.14,0,0,0,.04,.75);part(knee,'facet','silver',0,-.17,.10,.09,.17,.05,0,0,0,0,.7);}
    }
  }
  function guardian(actor,t,protectedState,animation){
    const scale=animation.victory?Math.max(.05,1-animation.victory):1,m=guardianMaterials(animation.phase||1);
    const action=animation.guardianAction||{kind:'idle',progress:0};
    const pose=locomotionPose(t,animation.bossMoving,-1,{guardian:true,reducedMotion:animation.reducedMotion,gaitPhase:animation.gaitPhase});
    const lift=action.kind==='smash_warning'?-2.2*action.progress:action.kind==='smash_effect'?-2.2*(1-action.progress):action.kind==='orb_warning'?-1.2*action.progress:action.kind==='orb_release'?-1.2*(1-action.progress):action.kind==='dash_warning'||action.kind==='blink_warning'?-.65*action.progress:0;
    const actionLean=action.kind==='orb_warning'?-.12*action.progress:action.kind==='orb_release'?.14*(1-action.progress):action.kind==='smash_warning'?-.10*action.progress:action.kind==='smash_effect'?.20*(1-action.progress):action.kind==='dash_warning'?-.12*action.progress:0;
    const mobility=guardianMobilityPose(animation);
    const root=transform(actor.x,pose.bob+pose.breath+mobility.lift*2,actor.z,scale,scale,scale,actor.heading,actionLean+mobility.lean);
    const pulse=animation.reducedMotion?.65:.6+.25*Math.sin(t*2.2);
    draw('floor',transform(actor.x,.012,actor.z,1.65*scale,1,1.2*scale,actor.heading),'dark');
    part(root,'ball','slate',0,2.04,0,.84,1.22,.63);
    part(root,'guardianPlate',m.plate,0,2.60,.03,.98,.79,.72,0,0,0,0,.35);
    if(budget.detail)part(root,'guardianPlate',m.overlay,0,2.66,.18,.83,.61,.60,0,0,0,.015,.48);
    part(root,'facet','gold',0,2.62,.60,.62,.52,.19,0,0,0,0,.7);
    part(root,'crystal',m.core,0,2.64,.78,.38,.42,.24,animation.reducedMotion?0:t*.45,0,0,pulse,.6);
    part(root,'guardianCrown',m.plate,0,3.56,0,.53,.53,.47,0,0,0,0,.45);
    if(budget.detail)part(root,'guardianCrown','gold',0,3.91,-.025,.40,.15,.35,0,0,0,.05,.65);
    part(root,'ball','dark',0,3.55,.38,.38,.14,.10);
    if(budget.detail){part(root,'ring','gold',0,2.12,0,.69,.22,.69,0,0,0,.08,.7);part(root,'facet','silver',0,3.82,.37,.18,.14,.09,0,0,0,.02,.55);}
    for(const side of [-1,1]){
      part(root,'facet',m.core,side*.17,3.57,.46,.09,.065,.06,0,0,0,1.0);
      part(root,'spike','gold',side*.35,3.98,0,.16,.39,.15,0,0,-side*.35,0,.65);
      const gait=locomotionPose(t,animation.bossMoving,side,{guardian:true,reducedMotion:animation.reducedMotion,gaitPhase:animation.gaitPhase});
      const arm=childJoint(root,{x:side*1.08,y:2.82,rx:lift+gait.arm+mobility.arm,rz:side*.20});
      const elbow=childJoint(arm,{y:-.64,rx:action.kind==='idle'?gait.elbow:0});
      part(arm,'shoulder',m.plate,0,0,0,.52,.5,.49,0,0,0,0,.35);
      part(arm,'facet',m.core,side*.25,.32,0,.20,.42,.24,0,0,side*.25,.45);
      part(arm,'ball','slate',0,-.56,0,.28,.53,.28);
      part(elbow,'ring','gold',0,0,0,.34,.28,.34,0,0,0,.15,.6);
      part(elbow,'facet',m.plate,0,-.39,.04,.41,.48,.38);
      part(elbow,'facet',m.core,0,-.51,.37,.18,.21,.12,0,0,0,.6);
      const leg=childJoint(root,{x:side*.48,y:1.6,rx:gait.hip});
      const knee=childJoint(leg,{y:-.69,rx:gait.knee+mobility.knee});
      part(leg,'facet',m.plate,0,-.39,0,.41,.48,.44,0,0,0,0,.35);
      part(knee,'facet','slate',0,-.49,.06,.39,.48,.44);
      part(knee,'ball','gold',0,-.70,.21,.46,.20,.60,0,0,0,0,.6);
      if(budget.detail){part(arm,'facet','gold',side*.30,.08,.30,.17,.23,.10,0,0,0,.08,.65);part(leg,'facet','purple',0,-.64,.42,.12,.24,.08,0,0,0,.45);}
      if(budget.detail>1)part(root,'facet','gold',side*.68,2.29,.56,.13,.25,.09,0,0,side*.32,.06,.7);
    }
    renderGuardianPhase(root,{phase:animation.phase||1,part,t,detail:budget.detail,reducedMotion:animation.reducedMotion,phaseTransition:animation.phaseTransition});
    if(protectedState){for(const side of [-1,1])part(root,'crystal','ice',side*1.23,3.6,-.12,.10,.29,.10,animation.reducedMotion?0:t*.35,0,side*.20,.55);}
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
    gl.viewport(0,0,w,h);gl.clearColor(.045,.075,.13,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p);boundVao=null;materialKey='';gl.uniform1i(uniforms.instanced,0);gl.uniform1f(uniforms.phaseTint,world.phase>=3?1:world.phase===2?.45:0);gl.uniformMatrix4fv(uniforms.vp,false,vp);gl.uniform3fv(uniforms.eye,eye);
    gl.depthMask(false);try{draw('ball',transform(eye[0],eye[1],eye[2],58,58,58),'dark',0,0,-1);}finally{gl.depthMask(true);}
    gl.uniform1i(uniforms.instanced,1);for(const b of batches){if(b.s.detail>budget.detail)continue;material(b.s.color,b.s.glow,b.s.metal,b.s.ground,1);bind(b.vao);gl.drawElementsInstanced(gl.TRIANGLES,b.m.count,gl.UNSIGNED_SHORT,0,b.count);}gl.uniform1i(uniforms.instanced,0);
    const frameOcclusion=new Map(),viewEye={x:eye[0],z:eye[2]};
    for(const s of singles){if(s.detail>budget.detail)continue;if(s.obstruction){const o=s.obstruction;if(!frameOcclusion.has(o)){const radius=(o.radius||1.25)*(occluded.get(o)?1.18:1);const hide=sceneryObstructsView(o,viewEye,player,radius)||sceneryObstructsView(o,viewEye,target,radius)||(camera.mode==='guardian'&&sceneryObstructsView(o,viewEye,boss,radius));occluded.set(o,hide);frameOcclusion.set(o,hide);}if(frameOcclusion.get(o))continue;}draw(s.shape,s.m,s.color,s.glow,s.metal,s.ground);}
    renderSanctumAtmosphere({draw,t,detail:budget.detail,reducedMotion:world.reducedMotion,phase:world.phase});
    guardian(boss,t,!settings.eligible,world);
    hero(player,t,world);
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
  return {render,dispose(){for(const b of batches){gl.deleteVertexArray(b.vao);gl.deleteBuffer(b.buffer);}for(const m of Object.values(shapes)){gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.vbo);gl.deleteBuffer(m.ibo);}gl.deleteProgram(p);}};
}

// Context restoration rebuilds all GPU resources; study state remains outside the renderer.
export function createScene(canvas,onLost,onContext=()=>{}){
 let renderer=createRenderer(canvas),disposed=false,lost=false;
 const lose=e=>{e.preventDefault();if(disposed||lost)return;lost=true;renderer=null;onContext(true);};
 const restore=()=>{if(disposed||!lost)return;try{renderer=createRenderer(canvas);lost=false;onContext(false);}catch(e){onLost(e instanceof Error?e.message:'Arena graphics could not recover.');}};
 canvas.addEventListener('webglcontextlost',lose);canvas.addEventListener('webglcontextrestored',restore);
 return {render(world,settings){if(!lost&&!disposed)renderer?.render(world,settings);},dispose(){if(disposed)return;disposed=true;canvas.removeEventListener('webglcontextlost',lose);canvas.removeEventListener('webglcontextrestored',restore);renderer?.dispose();renderer=null;}};
}
