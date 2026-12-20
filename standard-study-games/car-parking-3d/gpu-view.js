import {display} from './platform-display.js';
import * as startup from './startup-errors.js';
// Asset-only WebGL 2; one geometry allocation per resident model and one reusable instance buffer.
import * as operatorModule1 from 'studyverse/sdk';
const {createLifecycle, attachContextLossHandler, reportGraphicsDiagnostic}=operatorModule1;
import * as operatorModule2 from './study-assets.js';
const {loadStudyAssets, sampleMotion}=operatorModule2;
import * as operatorModule3 from './graphics-quality.js';
const {createGraphicsControl, createGpuTimer, frustum, PRESETS}=operatorModule3;
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;layout(location=1) in vec3 normal;
layout(location=2) in vec3 origin;layout(location=3) in vec3 size;
layout(location=4) in vec2 turn;layout(location=5) in vec3 topColor;
layout(location=6) in vec3 northColor;layout(location=7) in vec3 eastColor;
layout(location=8) in vec3 southColor;layout(location=9) in vec3 westColor;
layout(location=10) in vec4 params;
uniform mat4 vp;
out vec3 n,local,world;out vec2 uv;flat out vec4 surface;flat out vec3 paint;
void main(){
 vec3 q=pos*size;vec3 nn=normal/max(size,vec3(.0001));
 if(abs(params.z)>.0001){float s=sin(params.z),c=cos(params.z);mat2 spin=mat2(c,s,-s,c);q.yz=spin*(q.yz-vec2(0.,size.z*.5))+vec2(0.,size.z*.5);nn.yz=spin*nn.yz;}
 mat2 rot=mat2(turn.x,turn.y,-turn.y,turn.x);q.xy=rot*q.xy;nn.xy=rot*nn.xy;
 n=nn;local=pos;world=origin+q;
 vec3 a=abs(normal);paint=a.z>=max(a.x,a.y)?topColor:a.x>a.y?(normal.x>0.?eastColor:westColor):(normal.y>0.?southColor:northColor);
 uv=(a.z>max(a.x,a.y)?pos.xy:a.x>a.y?pos.yz:pos.xz)*clamp(max(size.x,size.y)*.06,1.,64.);
 surface=params;gl_Position=vp*vec4(world,1.);
}`;
const FS=`#version 300 es
precision highp float;
in vec3 n,local,world;in vec2 uv;flat in vec4 surface;flat in vec3 paint;
uniform highp sampler2DArray detailMap;uniform float strength;uniform vec3 eye;
out vec4 frag;
void main(){
 if(surface.y<1.){float d=length(local.xy*2.);float a=1.-smoothstep(.22,1.,d);frag=vec4(paint,surface.y*a);return;}
 if(surface.w>.5){frag=vec4(paint,1.);return;}
 vec3 N=normalize(n),L=normalize(vec3(-.38,-.54,.78)),V=normalize(eye-world);
 float diffuse=max(dot(N,L),0.),spec=strength>0.?pow(max(dot(N,normalize(L+V)),0.),surface.x==0.?42.:15.):0.;
 float grain=strength>0.?(texture(detailMap,vec3(uv,surface.x)).r-.5)*strength:0.;
 vec3 lit=paint*(.57+.43*diffuse)*(1.+grain)+vec3(.92,.91,.85)*spec*(surface.x==0.?.19:surface.x==2.?.10:.025);
 frag=vec4(lit,1.);
}`;
const STRIDE=27,MAX=16384,colors=new Map();
function rgb(v){let c=colors.get(v);if(c)return c;c=typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)?[parseInt(v.slice(1,3),16)/255,parseInt(v.slice(3,5),16)/255,parseInt(v.slice(5,7),16)/255]:[1,1,1];if(colors.size<256)colors.set(v,c);return c;}
function diagnostic(code,stage,severity='error',metrics){reportGraphicsDiagnostic({code,stage,severity,rendererKind:'webgl2',...(metrics?{metrics}:{})});}
function check(gl,stage){const e=gl.getError();if(e===gl.NO_ERROR)return;throw startup.failAt([1280,1281,1282,1285,1286,37442].includes(e)?e:'unknown_error',stage,'Graphics operation unavailable. Retry launch.');}
function program(gl){let v,f,p;function compile(type,s){const x=gl.createShader(type);if(!x)throw startup.failAt('unknown_error','compile','Graphics shader allocation failed.');gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)){gl.deleteShader(x);throw startup.failAt('unknown_error','compile','Graphics shader could not compile. Retry launch.');}return x}try{v=compile(gl.VERTEX_SHADER,VS);f=compile(gl.FRAGMENT_SHADER,FS);p=gl.createProgram();if(!p)throw startup.failAt('unknown_error','compile','Graphics program could not be linked or allocated.');gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw startup.failAt('unknown_error','compile','Graphics program could not be linked or allocated.');return p;}catch(e){if(p)gl.deleteProgram(p);throw e;}finally{if(v)gl.deleteShader(v);if(f)gl.deleteShader(f);}}
function backend(gl,assets){
 const owned=new Map(),groups=new Map(),blocked=new Set(),timer=createGpuTimer(gl);let closed=false,frame=0,highUploads=0,quality=PRESETS.Auto,clip,stats,meshBytes=0,instanceBytes=0,textureBytes=4,p,neutral,texture,textureOn=false;
 function own(h,fn){if(!h)throw Error('Graphics resource unavailable.');owned.set(h,fn);return h}
 function release(h){const fn=owned.get(h);if(fn){owned.delete(h);try{fn(h)}catch{}}}
 function dispose(lost=false){if(closed)return;closed=true;timer.dispose(lost);if(!lost)for(const h of [...owned.keys()].reverse())release(h);owned.clear();groups.clear();geometry.clear();}
 const buffer=()=>own(gl.createBuffer(),h=>gl.deleteBuffer(h)),vao=()=>own(gl.createVertexArray(),h=>gl.deleteVertexArray(h));
 function attrib(loc,size,stride,offset,divisor=0){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride,offset);if(divisor)gl.vertexAttribDivisor(loc,divisor)}
 function makeTexture(size,pixels){const t=own(gl.createTexture(),h=>gl.deleteTexture(h));const alignment=gl.getParameter(gl.UNPACK_ALIGNMENT);try{gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R8,size,size,4,0,gl.RED,gl.UNSIGNED_BYTE,pixels);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,size>1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);if(size>1)gl.generateMipmap(gl.TEXTURE_2D_ARRAY);check(gl,'upload');return t;}catch(e){release(t);throw e;}finally{gl.pixelStorei(gl.UNPACK_ALIGNMENT,alignment);}}
 // Separate opaque/transparent instance groups borrow the same resident geometry.
 const geometry=new Map();
 function mesh(name,model){let g=geometry.get(name);if(g)return g;let v,i;try{v=buffer();i=buffer();gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.indices,gl.STATIC_DRAW);check(gl,'upload');g={v,i,count:model.indices.length,bytes:model.vertices.byteLength+model.indices.byteLength,refs:0};geometry.set(name,g);meshBytes+=g.bytes;return g;}catch(e){release(v);release(i);throw e;}finally{gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null)}}
 function allocate(name,modelKey,model){let a,b,g;try{g=mesh(modelKey,model);a=vao();b=buffer();gl.bindVertexArray(a);gl.bindBuffer(gl.ARRAY_BUFFER,g.v);attrib(0,3,24,0);attrib(1,3,24,12);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.i);gl.bindBuffer(gl.ARRAY_BUFFER,b);attrib(2,3,STRIDE*4,0,1);attrib(3,3,STRIDE*4,12,1);attrib(4,2,STRIDE*4,24,1);for(let k=0;k<5;k++)attrib(5+k,3,STRIDE*4,32+k*12,1);attrib(10,4,STRIDE*4,92,1);check(gl,'upload');const batch={name,modelKey,a,b,count:g.count,capacity:0,data:new Float32Array(STRIDE*16),used:0,last:frame,alpha:name.startsWith('alpha:')};g.refs++;groups.set(name,batch);return batch;}catch(e){release(a);release(b);if(g&&!g.refs){geometry.delete(modelKey);meshBytes-=g.bytes;release(g.i);release(g.v)}throw e;}finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null)}}
 function evict(name,g){release(g.a);release(g.b);groups.delete(name);instanceBytes-=g.capacity;const m=geometry.get(g.modelKey);if(m&&!--m.refs){geometry.delete(g.modelKey);meshBytes-=m.bytes;release(m.i);release(m.v)}}
 function acquire(name,projected,alpha){const key=(alpha?'alpha:':'')+name,detailed=!alpha&&quality.mode!=='Low'&&projected>=quality.lod&&assets.high[name]&&!blocked.has(name);let g;if(detailed){const hi='high:'+name;g=groups.get(hi);if(!g&&highUploads<2){highUploads++;try{g=allocate(hi,hi,assets.high[name]);}catch(e){if(gl.isContextLost())throw e;blocked.add(name);}}if(g)return g;}if(assets.high[name])stats.lod++;g=groups.get(key);if(!g){if(!assets.base[name])throw Error('Required model unavailable.');g=allocate(key,name,assets.base[name]);}return g;}
 try{
 p=own(program(gl),h=>gl.deleteProgram(h));neutral=makeTexture(1,new Uint8Array([128,128,128,128]));texture=neutral;const u=Object.fromEntries(['vp','eye','detailMap','strength'].map(n=>[n,gl.getUniformLocation(p,n)]));gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);check(gl,'init');
 function begin(vp,background,settings,eye){
  frame++;highUploads=0;quality=settings;clip=frustum(vp);stats={draws:0,triangles:0,culled:0,lod:0,newGpuMs:timer.poll()};
  for(const [n,g] of groups){if(frame-g.last>180||quality.mode==='Low'&&n.startsWith('high:'))evict(n,g);else g.used=0;}
  if(Boolean(settings.texture)!==textureOn){textureOn=Boolean(settings.texture);if(texture!==neutral)release(texture);texture=neutral;textureBytes=4;if(textureOn)try{texture=makeTexture(assets.size,assets.pixels);textureBytes+=Math.ceil(assets.pixels.byteLength*4/3)}catch(e){if(gl.isContextLost())throw e;}}
  timer.start();const c=rgb(background);gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clearColor(...c,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(p);gl.uniformMatrix4fv(u.vp,false,vp);gl.uniform3fv(u.eye,eye);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.uniform1i(u.detailMap,0);gl.uniform1f(u.strength,texture===neutral?0:.36);
 }
 function model(x,y,z,w,d,h,palette,angle=0,name='block',material=0,options={}){
  if(![x,y,z,w,d,h,angle].every(Number.isFinite)||w<=0||d<=0||h<=0)return;
  const radius=Math.hypot(w,d,h)*.5;if(!clip.sphere(x,y,z+h*.5,radius)){stats.culled++;return}
  const opacity=options.opacity??1,g=acquire(name,clip.pixels(x,y,z+h*.5,radius,gl.drawingBufferHeight),opacity<1);g.last=frame;
  if(g.used>=STRIDE*MAX)throw Error('Scene instance budget exceeded.');
  if(g.used+STRIDE>g.data.length){const data=new Float32Array(Math.min(STRIDE*MAX,g.data.length*2));data.set(g.data);g.data=data;}
  const at=g.used,top=palette[0],side=palette[1]||top,other=palette[2]||side,faces=palette.length>=5?palette:[top,side,other,side,other];g.data.set([x,y,z,w,d,h,Math.cos(angle),Math.sin(angle)],at);for(let j=0;j<5;j++)g.data.set(rgb(faces[j]),at+8+j*3);g.data.set([Math.max(0,Math.min(3,material)),opacity,options.spin||0,options.unlit?1:0],at+23);g.used+=STRIDE;
 }
 function draw(g){if(!g.used)return;gl.bindVertexArray(g.a);gl.bindBuffer(gl.ARRAY_BUFFER,g.b);const bytes=g.used*4;if(bytes>g.capacity){let size=Math.max(4096,g.capacity);while(size<bytes)size*=2;gl.bufferData(gl.ARRAY_BUFFER,size,gl.DYNAMIC_DRAW);check(gl,'upload');instanceBytes+=size-g.capacity;g.capacity=size;}gl.bufferSubData(gl.ARRAY_BUFFER,0,g.data,0,g.used);gl.drawElementsInstanced(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0,g.used/STRIDE);stats.draws++;stats.triangles+=g.count/3*g.used/STRIDE;}
 return {begin,model,end(){for(const g of groups.values())if(!g.alpha)draw(g);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);try{for(const g of groups.values())if(g.alpha)draw(g)}finally{gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);timer.end();}return {...stats,gpuMs:timer.value(),resident:geometry.size,assetBytes:meshBytes+textureBytes+instanceBytes}},dispose};
 }catch(e){dispose(gl.isContextLost());throw e;}
}
export function createGpuView(canvas,onAvailability=()=>{}){
 const life=createLifecycle(),abort=new AbortController(),graphics=createGraphicsControl(),root=canvas.closest('main'),notice=root.querySelector('[data-startup-notice]');notice.hidden=false;notice.textContent='Preparing offline graphics…';let settings=PRESETS.Auto,assets=null,gl=null,engine=null,closed=false,ready=false,failed=false,recovery=null,task=null,lastReport=-Infinity,limits=null,rendered=0;
 function present(){notice.hidden=true;root.classList.add('graphics-ready');root.classList.remove('graphics-unavailable');}
 function notify(state,message){ready=state;notice.hidden=false;notice.textContent=state?'Preparing first scene…':message||'Graphics unavailable.';root.classList.remove('graphics-ready');root.classList.add('graphics-unavailable');onAvailability(state,message);}
 function fail(error,stage='render'){if(closed||failed)return;if(stage==='render'&&recovery&&gl?.isContextLost())return;failed=true;display.dispose();abort.abort();try{recovery?.dispose();}catch{}recovery=null;try{engine?.dispose(Boolean(gl?.isContextLost()));}catch{}engine=null;try{assets?.dispose();}catch{}assets=null;root.style.removeProperty('--operator-art');const support=error?.startup?.code==='capability_unsupported'?'unsupported':gl?'supported':'unknown';const message=startup.reportFailure(error,stage,support);startup.showStartupFailure(root,message);notify(false,message);}
 life.add(()=>{display.dispose();closed=true;ready=false;abort.abort();recovery?.dispose();engine?.dispose(Boolean(gl?.isContextLost()));engine=null;assets?.dispose();assets=null;graphics.dispose();notice.hidden=true;});
 function build(){rendered=0;const dims=gl.getParameter(gl.MAX_VIEWPORT_DIMS),max=gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);limits=[Math.min(max,dims[0]),Math.min(max,dims[1])];return backend(gl,assets);}
 function prepare(){if(task)return task;task=(async()=>{let stage='decode';try{notice.hidden=false;notice.textContent='Preparing offline graphics…';assets=await loadStudyAssets(abort.signal,n=>{notice.textContent='Preparing offline graphics · '+n+'/4'});if(closed){assets.dispose();return false;}root.style.setProperty('--operator-art','url("'+assets.url+'")');stage='init';gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});if(!gl)throw startup.failAt('capability_unsupported','init','WebGL 2 is unavailable. Check browser graphics or return to Study Standard.');reportGraphicsDiagnostic({code:'unknown_error',stage:'init',severity:'info',rendererKind:'webgl2',rendererSupport:'supported'});engine=build();display.attach(canvas,gl);recovery=attachContextLossHandler(canvas,{onLost(){if(closed)return;engine?.dispose(true);engine=null;notify(false,'Graphics paused · restoring…');},onRebuildResources(){if(!closed&&!failed)engine=build();},onRestored(){if(!closed&&!failed){lastReport=-Infinity;notify(true,'');}},onRestoreFailed(){fail(startup.failAt('context_restore_failed','recovery','Graphics recovery failed. Reopen the game.'),'recovery');}});notify(true,'');return ready;}catch(e){if(!closed)fail(e,stage);return false;}})();return task}
 function begin(vp,background,eye){if(!ready||closed||!engine||gl.isContextLost())return false;settings=graphics.frame(display.scale,display.managed);const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return false;try{const ratio=Math.min(1.6,window.devicePixelRatio||1)*settings.scale,scale=Math.min(ratio,Math.sqrt(2000000/(w*h)),limits[0]/w,limits[1]/h);const bw=Math.max(1,Math.floor(w*scale)),bh=Math.max(1,Math.floor(h*scale));if(canvas.width!==bw)canvas.width=bw;if(canvas.height!==bh)canvas.height=bh;engine.begin(vp,background,settings,eye);return true;}catch(error){fail(error,'render');return false}}
 return {prepare,ready:()=>ready,quality:()=>settings,begin,motion:t=>sampleMotion(assets?.curve,t),model(...a){if(ready)try{engine.model(...a)}catch(error){fail(error,'render')}},end(){if(!ready||!engine)return false;try{const stats=engine.end();display.finish();if(++rendered===1||rendered%120===0)check(gl,'render');if(!notice.hidden)present();graphics.publish({...stats,renderer:'WebGL 2',scale:settings.scale});const now=performance.now();if(now-lastReport>=1000){lastReport=now;diagnostic('unknown_error','render','info',{reportedGpuBytes:stats.assetBytes+display.bytes});}return true;}catch(error){fail(error,'render');return false;}},dispose:life.dispose};
}
export function orthographicMatrix(cx,cy,w,h,scale){
 const ax=2*scale/w,ay=2*scale/h,depth=1/Math.max(8,w/scale+h/scale+12);
 return new Float32Array([ax,0,0,0,0,-.76*ay,-.65*depth,0,0,.65*ay,-.76*depth,0,-cx*ax,cy*.76*ay,cy*.65*depth,1]);
}
export function perspectiveMatrix(cam,right,up,forward,focal,w,h,near=30,far=12000){
 const fx=2*focal/w,fy=2*focal/h,a=(far+near)/(far-near),b=-2*far*near/(far-near);
 const dot=(v)=>v[0]*cam.x+v[1]*cam.y+v[2]*cam.z,tx=-dot(right),ty=-dot(up),tz=-dot(forward),out=[];
 for(let k=0;k<3;k++)out.push(fx*right[k],fy*up[k]+.08*forward[k],a*forward[k],forward[k]);
 out.push(fx*tx,fy*ty+.08*tz,a*tz+b,tz);return new Float32Array(out);
}
