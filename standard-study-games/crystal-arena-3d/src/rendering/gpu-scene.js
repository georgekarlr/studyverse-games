import {loadArenaAssets} from './asset-loader.js';
import {createArenaCamera,projectLabel} from './camera.js';
import {createTemple,dynamicScene} from './temple-scene.js';
import {createCrystalPresentation} from './crystal-visuals.js';
import {createPlayerPose} from './player-pose.js';
import {lightMatrix,SHADOW_SIZE} from './lighting.js';
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 origin;
layout(location=3) in vec3 size;
layout(location=4) in vec2 turn;
layout(location=5) in vec3 tint;
layout(location=6) in vec3 params;
layout(location=7) in float pitch;
uniform mat4 vp;
out vec3 world,n,local;
flat out vec3 color,material;
void main(){mat2 r=mat2(turn.x,-turn.y,turn.y,turn.x);vec3 p=pos*size;vec3 nn=normal/size;float c=cos(pitch),s=sin(pitch);mat2 tilt=mat2(c,s,-s,c);p.yz=tilt*p.yz;nn.yz=tilt*nn.yz;p.xz=r*p.xz;nn.xz=r*nn.xz;world=p+origin;n=normalize(nn);local=pos;color=tint;material=params;gl_Position=vp*vec4(world,1.);}
`;
const FS=`#version 300 es
precision highp float;
in vec3 world,n,local;
flat in vec3 color,material;
uniform vec3 eye;
uniform highp sampler2DArray atlas;
uniform highp sampler2D shadowDepth;
uniform mat4 lightVP;
out vec4 frag;
float shadow(vec3 N,vec3 L){vec4 q=lightVP*vec4(world,1.);vec3 p=q.xyz/q.w*.5+.5;if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;float bias=max(.0007,.0025*(1.-max(dot(N,L),0.)));vec2 texel=1./vec2(textureSize(shadowDepth,0));float sum=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)sum+=p.z-bias<=texture(shadowDepth,p.xy+vec2(float(x),float(y))*texel).r?1.:0.;return sum/9.;}
void main(){vec3 N=normalize(n),L=normalize(vec3(-.48,.84,.34)),V=normalize(eye-world);vec3 H=normalize(L+V);float diff=max(dot(N,L),0.),vis=shadow(N,L);vec3 a=abs(N);vec2 uv=a.y>max(a.x,a.z)?world.xz*.55:a.x>a.z?local.zy*1.6:local.xy*1.6;float g=texture(atlas,vec3(uv,material.z)).r;float rough=clamp(.82-material.y*.54+(g-.5)*.12,.15,.92);float spec=pow(max(dot(N,H),0.),mix(12.,96.,1.-rough))*material.y*.65*vis;float grain=(g-.5)*.32;float seam=0.;if(material.z<.5&&N.y>.9&&world.y<.03){vec2 tile=abs(fract(world.xz*.49+.5)-.5);seam=smoothstep(.478,.497,max(tile.x,tile.y))*.20;}float rim=pow(1.-max(dot(N,V),0.),3.);vec3 base=color*(.32+diff*.68*mix(.30,1.,vis)+grain-seam)+vec3(spec)+color*material.x*.62+vec3(.08,.15,.22)*rim*.33;float fog=smoothstep(32.,90.,length(eye-world));frag=vec4(mix(base,vec3(.07,.11,.16),fog*.42),1.);}
`;
const STRIDE=15;
function backend(gl,assets,staticCommands,layout){
 const cleanup=[];let closed=false;
 function own(obj,del){if(!obj)throw Error('Graphics allocation failed.');cleanup.push(()=>del.call(gl,obj));return obj;}
 function dispose(lost=false){if(closed)return;closed=true;if(!lost)for(const fn of cleanup.reverse())try{fn();}catch{}cleanup.length=0;}
 try{
 const shader=(kind,source)=>{const s=own(gl.createShader(kind),gl.deleteShader);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('3D shader compilation failed.');return s;};
 const program=own(gl.createProgram(),gl.deleteProgram);gl.attachShader(program,shader(gl.VERTEX_SHADER,VS));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,FS));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('3D shader linking failed.');
 const vp=gl.getUniformLocation(program,'vp'),eye=gl.getUniformLocation(program,'eye'),atlas=gl.getUniformLocation(program,'atlas'),lightVP=gl.getUniformLocation(program,'lightVP'),shadowUniform=gl.getUniformLocation(program,'shadowDepth'),light=lightMatrix(layout.radius);
 const depthProgram=own(gl.createProgram(),gl.deleteProgram);gl.attachShader(depthProgram,shader(gl.VERTEX_SHADER,VS));gl.attachShader(depthProgram,shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 void main(){}`));gl.linkProgram(depthProgram);if(!gl.getProgramParameter(depthProgram,gl.LINK_STATUS))throw Error('Shadow shader linking failed.');
 const depthVP=gl.getUniformLocation(depthProgram,'vp'),depth=own(gl.createTexture(),gl.deleteTexture),framebuffer=own(gl.createFramebuffer(),gl.deleteFramebuffer);
 gl.bindTexture(gl.TEXTURE_2D,depth);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SHADOW_SIZE,SHADOW_SIZE,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('3D shadow resources unavailable.');gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 const texture=own(gl.createTexture(),gl.deleteTexture);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R8,256,256,4,0,gl.RED,gl.UNSIGNED_BYTE,assets.material);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
 const groups=new Map();
 function groupCommands(commands){const map=new Map();for(const c of commands){if(!map.has(c.mesh))map.set(c.mesh,[]);map.get(c.mesh).push(c);}return map;}
 function pack(commands,dst){for(let i=0;i<commands.length;i++){const c=commands[i],o=i*STRIDE;dst.set([c.x,c.y,c.z,c.sx,c.sy,c.sz,Math.cos(c.angle),Math.sin(c.angle),...c.color,c.glow,c.metal,c.layer,c.pitch||0],o);}return dst;}
 function batch(vbo,ibo,usage,commands=[]){
  const vao=own(gl.createVertexArray(),gl.deleteVertexArray),instances=own(gl.createBuffer(),gl.deleteBuffer);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  for(const [loc,offset] of [[0,0],[1,12]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,offset);}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  for(const [loc,size,offset] of [[2,3,0],[3,3,12],[4,2,24],[5,3,32],[6,3,44],[7,1,56]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,STRIDE*4,offset);gl.vertexAttribDivisor(loc,1);}
  const data=new Float32Array(Math.max(1,commands.length)*STRIDE);gl.bufferData(gl.ARRAY_BUFFER,pack(commands,data),usage);return {vao,instances,data,count:commands.length};
 }
 const statics=groupCommands(staticCommands);
 for(const [name,m] of Object.entries(assets.meshes)){
  const vbo=own(gl.createBuffer(),gl.deleteBuffer),ibo=own(gl.createBuffer(),gl.deleteBuffer);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,m.vertices,gl.STATIC_DRAW);
  gl.bindVertexArray(null);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW);
  groups.set(name,{static:batch(vbo,ibo,gl.STATIC_DRAW,statics.get(name)||[]),dynamic:batch(vbo,ibo,gl.DYNAMIC_DRAW),count:m.indices.length});
 }
 gl.bindVertexArray(null);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(gl.getError()!==gl.NO_ERROR)throw Error('3D asset upload failed.');
 function draw(camera,commands){
  const dynamic=groupCommands(commands);
  for(const [name,g] of groups){const items=dynamic.get(name)||[],b=g.dynamic,needed=items.length*STRIDE;b.count=items.length;if(!needed)continue;gl.bindBuffer(gl.ARRAY_BUFFER,b.instances);if(needed>b.data.length){b.data=new Float32Array(Math.max(needed,b.data.length*2));gl.bufferData(gl.ARRAY_BUFFER,b.data.byteLength,gl.DYNAMIC_DRAW);}pack(items,b.data);gl.bufferSubData(gl.ARRAY_BUFFER,0,b.data,0,needed);}
  function drawGroups(shadows=false){for(const [name,g] of groups){if(shadows&&['disc','ring','facet','reliefSeal'].includes(name))continue;for(const b of [g.static,g.dynamic])if(b.count){gl.bindVertexArray(b.vao);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,b.count);}}gl.bindVertexArray(null);}
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,SHADOW_SIZE,SHADOW_SIZE);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.3,2.);gl.useProgram(depthProgram);gl.uniformMatrix4fv(depthVP,false,light);drawGroups(true);gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clearColor(.07,.11,.16,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.uniformMatrix4fv(vp,false,camera.vp);gl.uniform3fv(eye,camera.eye);gl.uniformMatrix4fv(lightVP,false,light);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.uniform1i(atlas,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);gl.uniform1i(shadowUniform,1);drawGroups();
 }
 return {draw,dispose};
 }catch(e){dispose();throw e;}
}
export async function createGpuScene({canvas,labels,layout,signal,onAvailability,camera=createArenaCamera()}){
 const gl=canvas.getContext('webgl2',{alpha:false,depth:true,antialias:true,powerPreference:'high-performance'});if(!gl)throw Error('Crystal Arena requires WebGL 2. Return to Study Standard on unsupported devices.');
 const assets=await loadArenaAssets(signal);if(signal.aborted)throw Error('Graphics loading cancelled.');
 const staticCommands=createTemple(layout),nodes=new Map(),coreLabelKey=Symbol('core-label'),wraithLabelKey=Symbol('wraith-label'),crystalPresentation=createCrystalPresentation(),playerPose=createPlayerPose();let engine=null,closed=false,reported=false,unavailable=false;
 function lost(e){e.preventDefault();engine?.dispose(true);engine=null;unavailable=true;for(const n of nodes.values())n.hidden=true;onAvailability(false,'3D graphics interrupted. Waiting for WebGL 2 to recover.');}
 function restored(){if(closed)return;try{engine=backend(gl,assets,staticCommands,layout);reported=false;unavailable=false;onAvailability(true,'3D graphics restored.');}catch{unavailable=true;onAvailability(false,'3D graphics could not recover. Return to Study Standard.');}}
 engine=backend(gl,assets,staticCommands,layout);
 canvas.addEventListener('webglcontextlost',lost,{signal});canvas.addEventListener('webglcontextrestored',restored,{signal});
 function updateLabels(view,visuals,camera,w,h){
  const seen=new Set();
  function label(id,text,point,tone){
   const p=projectLabel(camera.vp,point.x,point.y,point.z,w,h);if(!p)return;seen.add(id);let n=nodes.get(id);
   if(!n){n=document.createElement('span');n.className='ca-world-label';n.textContent=text;labels.append(n);nodes.set(id,n);}
   const transform='translate('+Math.round(p.x)+'px,'+Math.round(p.y)+'px) translate(-50%,-50%)';if(n.style.transform!==transform)n.style.transform=transform;
   if(n.dataset.tone!==tone)n.dataset.tone=tone;n.hidden=false;
  }
  for(const c of visuals){
   if(c.owner==='core')continue;
   const aimed=view.interaction?.kind==='pickup'&&view.interaction.id===c.id;
   label(c.id,c.letter,{x:c.x,y:c.y+c.sy+.17,z:c.z},c.owner==='player'?'carried':c.owner==='thief'?'stolen':aimed?'target':!c.pickupReady?'protected':'neutral');
  }
  // A dedicated key cannot collide with arbitrary host choice IDs.
  label(coreLabelKey,'CORE',{x:0,y:2.0,z:0},view.interaction?.kind==='deposit'?'target':'core');
  if(view.wraith.active)label(wraithLabelKey,'WRAITH',{x:view.wraith.x,y:2.35,z:view.wraith.z},'stolen');
  for(const [id,n] of nodes)if(!seen.has(id))n.hidden=true;
 }
 function draw(view){
  if(closed||unavailable||!engine||gl.isContextLost())return;
  try{
   const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),d=Math.min(1.6,window.devicePixelRatio||1,Math.sqrt(2000000/(w*h)));
   const bw=Math.max(1,Math.round(w*d)),bh=Math.max(1,Math.round(h*d));if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;}
   const cameraFrame=camera.frame(view,w,h),visuals=crystalPresentation.frame(view,cameraFrame.reduced);engine.draw(cameraFrame,dynamicScene(view,cameraFrame.reduced,visuals,playerPose.frame(view,cameraFrame.reduced)));if(!reported){reported=true;if(gl.getError()!==gl.NO_ERROR)throw Error('3D rendering failed.');}
   updateLabels(view,visuals,cameraFrame,w,h);
  }catch{unavailable=true;onAvailability(false,'3D rendering failed. Return to Study Standard.');}
 }
 return {draw,dispose(){if(closed)return;closed=true;engine?.dispose(gl.isContextLost());engine=null;labels.replaceChildren();nodes.clear();crystalPresentation.clear();}};
}
