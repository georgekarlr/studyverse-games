import {display} from '../platform-display.js';
import {attachContextLossHandler,reportGraphicsDiagnostic} from 'studyverse/sdk';
import {fail,checkGraphics,safeArenaMessage} from '../arena-errors.js';
import {createArenaCamera,projectLabel} from './camera.js';
import {createTemple,createAssetPresentation} from './asset-scene.js';
import {samplePalette} from './animation-playback.js';
import {PART_FLOATS,PART_TEXELS,VERTEX_FLOATS,paletteTextureLayout} from './composite-format.js';
import {createCrystalPresentation} from './crystal-visuals.js';
import {lightMatrix} from './lighting.js';
import {createGraphicsQuality,renderSize} from './graphics-quality.js';
import {meshRadii,unionBounds,chooseMesh,castsShadow} from './mesh-visibility.js';
import {createGpuTimer} from './gpu-timer.js';
import {createCrystalViewport} from './viewport.js';
const VS=`#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 origin;
layout(location=3) in vec3 size;
layout(location=4) in vec2 turn;
layout(location=5) in vec3 tint;
layout(location=6) in vec3 params;
layout(location=8) in vec3 sourceLocal;
layout(location=9) in float part;
uniform mat4 vp;
uniform highp sampler2D poses;
out vec3 world,n,local;
flat out vec3 color,material;
vec4 row(int i){return texelFetch(poses,ivec2(int(part)*8+i,gl_InstanceID),0);}
void main(){
 vec4 p0=vec4(pos,1.),n0=vec4(normal,0.);
 vec3 p=vec3(dot(row(0),p0),dot(row(1),p0),dot(row(2),p0));
 vec3 nn=vec3(dot(row(3),n0),dot(row(4),n0),dot(row(5),n0));
 vec4 col=row(6),mat=row(7);
 mat2 r=mat2(turn.x,-turn.y,turn.y,turn.x);
 p*=size;nn/=size;p.xz=r*p.xz;nn.xz=r*nn.xz;
 world=p+origin;n=normalize(nn);local=sourceLocal;color=col.rgb*tint;material=vec3(col.a+params.x,mat.x,mat.y);
 gl_Position=vp*vec4(world,1.);
}
`;
const FS=`#version 300 es
precision highp float;
in vec3 world,n,local;
flat in vec3 color,material;
uniform vec3 eye;
uniform highp sampler2DArray atlas;
uniform highp sampler2D shadowDepth;
uniform mat4 lightVP;
uniform int shadowMode;
out vec4 frag;
float shadow(vec3 N,vec3 L){if(shadowMode==0)return 1.;vec4 q=lightVP*vec4(world,1.);vec3 p=q.xyz/q.w*.5+.5;if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;float bias=max(.0007,.0025*(1.-max(dot(N,L),0.)));if(shadowMode==1)return p.z-bias<=texture(shadowDepth,p.xy).r?1.:0.;vec2 texel=1./vec2(textureSize(shadowDepth,0));float sum=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)sum+=p.z-bias<=texture(shadowDepth,p.xy+vec2(float(x),float(y))*texel).r?1.:0.;return sum/9.;}
void main(){vec3 N=normalize(n),L=normalize(vec3(-.48,.84,.34)),V=normalize(eye-world);vec3 H=normalize(L+V);float diff=max(dot(N,L),0.),vis=shadow(N,L);vec3 a=abs(N);vec2 uv=a.y>max(a.x,a.z)?world.xz*.55:a.x>a.z?local.zy*1.6:local.xy*1.6;float g=texture(atlas,vec3(uv,material.z)).r;float rough=clamp(.82-material.y*.54+(g-.5)*.12,.15,.92);float spec=pow(max(dot(N,H),0.),mix(12.,96.,1.-rough))*material.y*.65*vis;float grain=(g-.5)*.32;float seam=0.;if(material.z<.5&&N.y>.9&&world.y<.03){vec2 tile=abs(fract(world.xz*.49+.5)-.5);seam=smoothstep(.478,.497,max(tile.x,tile.y))*.20;}float rim=pow(1.-max(dot(N,V),0.),3.);vec3 base=color*(.32+diff*.68*mix(.30,1.,vis)+grain-seam)+vec3(spec)+color*material.x*.62+vec3(.08,.15,.22)*rim*.33;float fog=smoothstep(32.,90.,length(eye-world));frag=vec4(mix(base,vec3(.07,.11,.16),fog*.42),1.);}
`;
const STRIDE=15;
function backend(gl,assets,staticCommands,layout){
 const cleanup=new Map(),groups=new Map(),radii=meshRadii(assets.meshes),timer=createGpuTimer(gl);
 const viewFrustum=assets.visibility,dynamic=new Map(),offscreen=new Map();let residentBaseBytes=0;
 let closed=false,frame=0,shadowSize=-1,shadowFrame=-Infinity,staticKey='',staticGroups=new Map(),uploadBytes=0,uploads=0,skips=0;
 function own(obj,del){if(!obj)fail('allocation');cleanup.set(obj,()=>del.call(gl,obj));return obj;}
 function release(obj){const fn=cleanup.get(obj);if(fn){fn();cleanup.delete(obj);}}
 function dispose(lost=false){if(closed)return;closed=true;timer.dispose(lost);if(!lost)for(const fn of [...cleanup.values()].reverse())try{fn();}catch{}cleanup.clear();groups.clear();staticGroups.clear();}
 try{
 if(VERTEX_FLOATS!==10||PART_FLOATS!==32||PART_TEXELS!==8||typeof paletteTextureLayout!=='function')fail('graphics_contract');
 const maxTextureSize=gl.getParameter(gl.MAX_TEXTURE_SIZE);if(!Number.isSafeInteger(maxTextureSize)||maxTextureSize<1)fail('palette_dimensions');
 const shader=(kind,source)=>{const s=own(gl.createShader(kind),gl.deleteShader);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))fail('shader_compile');return s;};
 function makeProgram(vs,fs){const program=own(gl.createProgram(),gl.deleteProgram),v=shader(gl.VERTEX_SHADER,vs),f=shader(gl.FRAGMENT_SHADER,fs);gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))fail('shader_link');gl.detachShader(program,v);gl.detachShader(program,f);release(v);release(f);return program;}
 const program=makeProgram(VS,FS),depthProgram=makeProgram(VS,`#version 300 es
 precision highp float;
 void main(){}`);checkGraphics(gl,'shader');
 const vp=gl.getUniformLocation(program,'vp'),eye=gl.getUniformLocation(program,'eye'),atlas=gl.getUniformLocation(program,'atlas'),lightVP=gl.getUniformLocation(program,'lightVP'),shadowUniform=gl.getUniformLocation(program,'shadowDepth'),shadowMode=gl.getUniformLocation(program,'shadowMode'),depthVP=gl.getUniformLocation(depthProgram,'vp');
 let light=lightMatrix(layout.radius);
 const poseUniform=gl.getUniformLocation(program,'poses'),depthPose=gl.getUniformLocation(depthProgram,'poses');if(poseUniform===null||depthPose===null||gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)<1)fail('allocation');
 const depth=own(gl.createTexture(),gl.deleteTexture),framebuffer=own(gl.createFramebuffer(),gl.deleteFramebuffer);
 function resizeShadow(size){
  if(size===shadowSize)return;gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);const n=Math.max(1,size);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,n,n,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);checkGraphics(gl,'shadow');if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)fail('shadow');gl.bindFramebuffer(gl.FRAMEBUFFER,null);shadowSize=size;shadowFrame=-Infinity;
 }
 resizeShadow(0);
 const texture=own(gl.createTexture(),gl.deleteTexture);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);const alignment=gl.getParameter(gl.UNPACK_ALIGNMENT);try{gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R8,256,256,4,0,gl.RED,gl.UNSIGNED_BYTE,assets.material);checkGraphics(gl,'material');}finally{gl.pixelStorei(gl.UNPACK_ALIGNMENT,alignment);}gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);checkGraphics(gl,'material');
 function push(map,name,c){let list=map.get(name);if(!list){list=[];map.set(name,list);}list.push(c);}

 function pack(commands,dst){for(let i=0;i<commands.length;i++){const c=commands[i],o=i*STRIDE;dst[o]=c.x;dst[o+1]=c.y;dst[o+2]=c.z;dst[o+3]=c.sx;dst[o+4]=c.sy;dst[o+5]=c.sz;dst[o+6]=Math.cos(c.angle);dst[o+7]=Math.sin(c.angle);dst[o+8]=c.color[0];dst[o+9]=c.color[1];dst[o+10]=c.color[2];dst[o+11]=c.glow;dst[o+12]=0;dst[o+13]=0;dst[o+14]=0;}}
 function capacity(name,kind){if(kind==='static')return 32;return /^(golem|answerCrystal|shadow|transfer|sessionHolder|sessionCollectible)/.test(name)?128:32;}
 function batch(vbo,ibo,m,cap){
  const dims=paletteTextureLayout(m.slots,cap,maxTextureSize);if(!dims)fail('palette_dimensions');
  const {width,height,floats}=dims;
  const vao=own(gl.createVertexArray(),gl.deleteVertexArray),instances=own(gl.createBuffer(),gl.deleteBuffer),poseTexture=own(gl.createTexture(),gl.deleteTexture);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  for(const [loc,size,offset] of [[0,3,0],[1,3,12],[8,3,24],[9,1,36]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,VERTEX_FLOATS*4,offset);}
  checkGraphics(gl,'vertex_layout');
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  gl.bufferData(gl.ARRAY_BUFFER,cap*STRIDE*4,gl.DYNAMIC_DRAW);checkGraphics(gl,'instance_setup');
  for(const [loc,size,offset] of [[2,3,0],[3,3,12],[4,2,24],[5,3,32],[6,3,44]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,STRIDE*4,offset);gl.vertexAttribDivisor(loc,1);}
  checkGraphics(gl,'instance_setup');
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,poseTexture);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,width,height);checkGraphics(gl,'palette_setup');gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  checkGraphics(gl,'palette_setup');gl.bindVertexArray(null);return {vao,instances,poseTexture,width,cap,m,data:new Float32Array(cap*STRIDE),scratch:new Float32Array(cap*STRIDE),palette:new Float32Array(floats),poseScratch:new Float32Array(floats),count:0,lastCount:-1};
 }
 function same(a,b,n){for(let i=0;i<n;i++)if(a[i]!==b[i])return false;return true;}
 function upload(b,commands){
  b.count=commands.length;if(!b.count)return;if(b.count>b.cap)fail('allocation');
  const n=b.count*STRIDE,pn=b.count*b.m.slots*PART_FLOATS;pack(commands,b.scratch);
  for(let i=0;i<b.count;i++)samplePalette(b.m,commands[i],b.poseScratch,i*b.m.slots*PART_FLOATS);
  const changed=b.lastCount!==b.count,instanceChanged=changed||!same(b.data,b.scratch,n),poseChanged=changed||!same(b.palette,b.poseScratch,pn);
  if(instanceChanged){gl.bindBuffer(gl.ARRAY_BUFFER,b.instances);gl.bufferSubData(gl.ARRAY_BUFFER,0,b.scratch,0,n);if(b.lastCount<0)checkGraphics(gl,'instance');const previous=b.data;b.data=b.scratch;b.scratch=previous;uploadBytes+=n*4;uploads++;}else skips++;
  if(poseChanged){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,b.poseTexture);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,b.width,b.count,gl.RGBA,gl.FLOAT,b.poseScratch,0);if(b.lastCount<0)checkGraphics(gl,'palette_upload');const previous=b.palette;b.palette=b.poseScratch;b.poseScratch=previous;uploadBytes+=pn*4;uploads++;}else skips++;
  b.lastCount=b.count;
 }
 function acquire(name){
  let g=groups.get(name);if(g)return g;
  const m=assets.meshes[name];if(!m)fail('mesh');
  const vbo=own(gl.createBuffer(),gl.deleteBuffer),ibo=own(gl.createBuffer(),gl.deleteBuffer);
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,m.vertices,gl.STATIC_DRAW);checkGraphics(gl,'vertex_upload');gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW);checkGraphics(gl,'index_upload');
  g={vbo,ibo,static:batch(vbo,ibo,m,capacity(name,'static')),dynamic:batch(vbo,ibo,m,capacity(name,'dynamic')),offscreen:batch(vbo,ibo,m,capacity(name,'offscreen')),count:m.indices.length,bytes:m.vertices.byteLength+m.indices.byteLength,bounds:null};checkGraphics(gl,'mesh');groups.set(name,g);return g;
 }
 // Every required object and authored detail variant is resident before gameplay.
 for(const name of Object.keys(assets.meshes))acquire(name);
 residentBaseBytes=Math.ceil(assets.material.byteLength*4/3);for(const g of groups.values()){residentBaseBytes+=g.bytes;for(const b of [g.static,g.dynamic,g.offscreen])residentBaseBytes+=b.data.byteLength+b.palette.byteLength;}
 function prepareStatic(config){
  const key=String(config.staticLow);if(key===staticKey)return;
  staticKey=key;staticGroups=new Map();shadowFrame=-Infinity;
  for(const c of staticCommands)push(staticGroups,chooseMesh(c,assets.meshes,config.staticLow),c);
  for(const g of groups.values()){g.static.count=0;g.bounds=null;}
  for(const [name,list] of staticGroups){const g=acquire(name);upload(g.static,list,true);g.bounds=unionBounds(list,radii);}
 }
 gl.bindVertexArray(null);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 checkGraphics(gl,'setup');
 function draw(camera,commands,config){
  frame++;uploadBytes=uploads=skips=0;const start=performance.now(),gpuMs=timer.poll();timer.begin();
  let calls=0,triangles=0,shadowCalls=0,shadowTriangles=0,culled=0,simplified=0;
  try{
   resizeShadow(config.shadow);prepareStatic(config);viewFrustum.update(camera.vp);const visible=viewFrustum.visible;
   for(const list of dynamic.values())list.length=0;for(const list of offscreen.values())list.length=0;
   const updateShadow=config.shadow>0&&(frame-shadowFrame>=config.shadowEvery);
   // Batch culling and detail selection. Off-screen shadow casters still
   // participate on frames that refresh the shadow map.
   const height=gl.drawingBufferHeight;
   for(let start=0;start<commands.length;){
    const count=viewFrustum.classify(commands,start,radii,height,config.lod);
    for(let i=0;i<count;i++){
     const c=commands[start+i],flags=viewFrustum.result(i),shown=flags&1;
     if(!shown){culled++;if(!updateShadow||!castsShadow(c.mesh))continue;}
     const name=chooseMesh(c,assets.meshes,flags&2);
     if(name!==c.mesh)simplified++;
     push(shown?dynamic:offscreen,name,c);
    }
    start+=count;
   }
   for(const g of groups.values()){g.dynamic.count=0;g.offscreen.count=0;}
   for(const [name,list] of dynamic)if(list.length)upload(acquire(name).dynamic,list);
   for(const [name,list] of offscreen)if(list.length)upload(acquire(name).offscreen,list);
   function drawBatch(g,b,shadow){if(!b.count)return;gl.bindVertexArray(b.vao);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,b.poseTexture);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_INT,0,b.count);if(shadow){shadowCalls++;shadowTriangles+=g.count/3*b.count;}else{calls++;triangles+=g.count/3*b.count;}}
   if(updateShadow){
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,config.shadow,config.shadow);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.3,2.);gl.useProgram(depthProgram);gl.uniformMatrix4fv(depthVP,false,light);gl.uniform1i(depthPose,2);
    for(const [name,g] of groups)if(castsShadow(name)){drawBatch(g,g.static,true);drawBatch(g,g.dynamic,true);drawBatch(g,g.offscreen,true);}gl.bindVertexArray(null);gl.disable(gl.POLYGON_OFFSET_FILL);shadowFrame=frame;
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clearColor(.07,.11,.16,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.uniformMatrix4fv(vp,false,camera.vp);gl.uniform1i(poseUniform,2);gl.uniform3fv(eye,camera.eye);gl.uniformMatrix4fv(lightVP,false,light);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.uniform1i(atlas,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);gl.uniform1i(shadowUniform,1);gl.uniform1i(shadowMode,config.shadow===0?0:config.shadow<=512?1:2);
   for(const [name,g] of groups){
    if(g.static.count){if(visible(g.bounds))drawBatch(g,g.static,false);else culled+=g.static.count;if(name.endsWith('Low'))simplified+=g.static.count;}
    drawBatch(g,g.dynamic,false);
   }
   gl.bindVertexArray(null);
   const residentBytes=residentBaseBytes+Math.max(1,shadowSize)**2*4;
   return {calls,triangles,shadowCalls,shadowTriangles,culled,simplified,residentBytes,uploads,uploadBytes,skips,meshes:groups.size,gpuMs,cpuMs:performance.now()-start,width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,shadow:config.shadow,tier:config.name};
  }finally{timer.end();}
 }
 return {draw,dispose,updateLayout(commands,next){staticCommands=commands;light=lightMatrix(next.radius);staticKey='';shadowFrame=-Infinity;}};
 }catch(e){dispose();throw e;}
}
export async function createGpuScene({canvas,labels,layout,assets,signal,onAvailability,camera,quality}){
 camera=camera||createArenaCamera();quality=quality||createGraphicsQuality();
 let gl;try{gl=canvas.getContext('webgl2',{alpha:false,depth:true,antialias:false,powerPreference:'high-performance'});}catch{}if(!gl){reportGraphicsDiagnostic({code:'capability_unsupported',stage:'init',severity:'error',rendererKind:'webgl2',rendererSupport:'unsupported'});fail('webgl');}
 if(gl.isContextLost())fail('context');if(signal.aborted)fail('cancelled');
 const viewportLimits=gl.getParameter(gl.MAX_VIEWPORT_DIMS),renderLimit=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),limits={width:Math.min(viewportLimits[0],renderLimit),height:Math.min(viewportLimits[1],renderLimit)};
 let staticCommands=createTemple(layout);const nodes=new Map(),coreLabelKey=Symbol('core-label'),startLabelKey=Symbol('start-label'),towerLabelKey=Symbol('tower-label'),crystalPresentation=createCrystalPresentation(assets.meshes),presentation=createAssetPresentation(assets.meshes);let engine=null,closed=false,reported=false,unavailable=false,lastReport=-Infinity;
 engine=backend(gl,assets,staticCommands,layout);const viewport=createCrystalViewport(canvas),seenLabels=new Set();
 reportGraphicsDiagnostic({code:'unknown_error',stage:'init',severity:'info',rendererKind:'webgl2',rendererSupport:'supported'});
 display.attach(canvas,gl,true);
 const recovery=attachContextLossHandler(canvas,{
  onLost(){if(closed)return;quality.resetClock();engine?.dispose(true);engine=null;unavailable=true;for(const n of nodes.values())n.hidden=true;onAvailability(false,'3D graphics interrupted. Waiting for WebGL 2 to recover.');},
  onRebuildResources(){if(!closed&&!signal.aborted)engine=backend(gl,assets,staticCommands,layout);},
  onRestored(){if(closed||signal.aborted)return;quality.resetClock();reported=false;lastReport=-Infinity;unavailable=false;onAvailability(true,'3D graphics restored.');},
  onRestoreFailed(error){if(closed)return;unavailable=true;onAvailability(false,safeArenaMessage(error,'render')+' Return to Study Standard.');}
 });
 const cancelRecovery=()=>{display.dispose();viewport.dispose();recovery.dispose();};signal.addEventListener('abort',cancelRecovery,{once:true});
 function updateLabels(view,visuals,camera,w,h){
  const seen=seenLabels;seen.clear();
  function label(id,text,point,tone){
   const p=projectLabel(camera.vp,point.x,point.y,point.z,w,h);if(!p)return;seen.add(id);let n=nodes.get(id);
   if(!n){n=document.createElement('span');n.className='ca-world-label';n.textContent=text;labels.append(n);nodes.set(id,n);}if(n.textContent!==text)n.textContent=text;
   const transform='translate('+Math.round(p.x)+'px,'+Math.round(p.y)+'px) translate(-50%,-50%)';if(n.style.transform!==transform)n.style.transform=transform;
   if(n.dataset.tone!==tone)n.dataset.tone=tone;if(n.hidden)n.hidden=false;
  }
  for(const c of visuals){
   if(c.owner!=='world'||view.phase==='transforming'||view.phase==='emerging')continue;
   const aimed=view.attackTarget?.id===c.id,ground=view.crystals[c.slot];
   label('golem:'+c.id,c.letter+' · '+ground.hitsLeft+'/5',{x:ground.x,y:1.96,z:ground.z},aimed?'target':'neutral');
  }
  // A dedicated key cannot collide with arbitrary host choice IDs.
  for(const h of ['transforming','emerging'].includes(view.phase)?[]:view.holders||[])label('holder:'+h.id,h.label+(h.occupied?' · '+h.occupied:' · ◇'),{x:h.x,y:1.05,z:h.z},view.interactTarget?.kind==='holder'&&view.interactTarget.id===h.id?'target':'core');
  label(coreLabelKey,view.phase==='complete'?'FINISH & REVIEW':'ENERGY CRYSTAL',{x:0,y:2.0,z:0},'core');
  label(startLabelKey,'START',{x:view.layout.start.x,y:.22,z:view.layout.start.z},'core');
  label(towerLabelKey,'FIREBALL TOWER',{x:view.hazards.tower.x,y:2.75,z:view.hazards.tower.z},'core');
  for(const [id,n] of nodes)if(!seen.has(id)){n.remove();nodes.delete(id);}
 }
 const shadowLevels={off:0,low:512,medium:1024,high:1536};
 function frameQuality(){
   const base=quality.config(),level=display.shadow;
   // Local geometry and pixel budgets remain upper bounds.
   return {...base,scale:base.scale*display.scale,
     shadow:level?shadowLevels[level]:base.shadow,
     shadowEvery:level?(level==='low'?2:1):base.shadowEvery};
 }
 function draw(view){
  if(closed||unavailable||!engine||gl.isContextLost())return;
  try{
   if(view.layout!==layout){layout=view.layout;staticCommands=createTemple(layout);engine.updateLayout(staticCommands,layout);crystalPresentation.clear();}
   const now=performance.now(),config=frameQuality(),{width:w,height:h,dpr}=viewport.read();
   const {w:bw,h:bh}=renderSize(w,h,dpr,limits,config.scale);if(canvas.width!==bw)canvas.width=bw;if(canvas.height!==bh)canvas.height=bh;
   const cameraFrame=camera.frame(view,w,h),visuals=crystalPresentation.frame(view,cameraFrame.reduced);const report={...engine.draw(cameraFrame,presentation.frame(view,cameraFrame.reduced,visuals),config),backlogMs:view.presentation?.backlogMs??0,discardedMs:view.presentation?.discardedMs??0};display.finish();report.residentBytes+=display.bytes;quality.sample(now,view.phase==='playing'&&!view.paused&&!document.hidden,report);if(!reported||now-lastReport>=1000){checkGraphics(gl,'frame');reported=true;}
   if(now-lastReport>=1000){lastReport=now;const s=quality.view().stats,metrics={reportedGpuBytes:Math.max(0,report.residentBytes),canvasWidth:report.width,canvasHeight:report.height,cpuSubmissionMs:report.cpuMs,gpuElapsedMs:report.gpuMs};const frameMs=s?.frameMs;if(Number.isFinite(frameMs)&&frameMs>0&&!view.paused&&!document.hidden){metrics.fps=Math.min(240,1000/frameMs);metrics.frameIntervalP50Ms=s.p50;metrics.frameIntervalP95Ms=s.p95;metrics.worstFrameIntervalMs=s.worst;metrics.longFrameCount=s.longFrames;}reportGraphicsDiagnostic({code:'unknown_error',stage:'render',severity:'info',rendererKind:'webgl2',metrics});}
   updateLabels(view,visuals,cameraFrame,w,h);
  }catch(error){if(gl.isContextLost())return;unavailable=true;quality.resetClock();engine?.dispose();engine=null;for(const n of nodes.values())n.hidden=true;onAvailability(false,safeArenaMessage(error,'render')+' Return to Study Standard.');}
 }
 return {draw,pick(x,y){let best=null,d=36;for(const [id,n] of nodes){if(n.hidden||id===startLabelKey||id===towerLabelKey)continue;const r=n.getBoundingClientRect(),a=Math.hypot(x-r.left-r.width/2,y-r.top-r.height/2);if(a<d){d=a;best=id===coreLabelKey?{kind:'energy',id:'central'}:String(id).startsWith('holder:')?{kind:'holder',id:String(id).slice(7)}:{kind:'attack',id:String(id).slice(6)};}}return best;},dispose(){if(closed)return;closed=true;display.dispose();viewport.dispose();signal.removeEventListener('abort',cancelRecovery);recovery.dispose();engine?.dispose(gl.isContextLost());engine=null;labels.replaceChildren();nodes.clear();crystalPresentation.clear();}};
}
