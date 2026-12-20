import {display} from './platform-display.js';
// Standalone WebGL2 renderer. The original Canvas2D canvas is retained as an overlay/fallback.
// World axes: x east, y south, z up. No SDK or gameplay state enters this module.
import {createStudyAssetSource} from './study-assets.js';
import {createGraphicsControl,createGpuTimer,frustum,PRESETS} from './graphics-quality.js';
const VERTEX_BOX=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float face;
layout(location=3) in vec3 origin;
layout(location=4) in vec3 size;
layout(location=5) in vec2 rotation;
layout(location=6) in vec3 topColor;
layout(location=7) in vec3 northColor;
layout(location=8) in vec3 eastColor;
layout(location=9) in vec3 southColor;
layout(location=10) in vec3 westColor;
uniform mat4 vp;
out vec3 color;
out vec3 n;
out vec3 local;
void main(){
 vec3 q=position*size;
 mat2 turn=mat2(rotation.x,rotation.y,-rotation.y,rotation.x);
 q.xy=turn*q.xy; vec3 nn=normalize(normal/max(size,vec3(.0001)));n=vec3(turn*nn.xy,nn.z);local=position;
 color=face<.5?topColor:face<1.5?northColor:face<2.5?eastColor:face<3.5?southColor:westColor;
 gl_Position=vp*vec4(origin+q,1.);
}`;
const VERTEX_POLY=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec4 rgba;
uniform mat4 vp;
out vec4 color;
void main(){color=rgba;gl_Position=vp*vec4(position,1.);}`;
const FRAGMENT_BOX=`#version 300 es
precision highp float;
in vec3 color;
in vec3 n;
in vec3 local;
uniform highp sampler2DArray surfaceMap;
uniform float materialLayer;
uniform float surfaceStrength;
out vec4 frag;
void main(){
 float light=.84+.16*max(0.,dot(normalize(n),normalize(vec3(-.4,-.6,1.))));
 vec3 a=abs(normalize(n));vec2 uv=(a.z>max(a.x,a.y)?local.xy:a.x>a.y?local.yz:local.xz)*2.;float detail=surfaceStrength>0.? (texture(surfaceMap,vec3(uv,materialLayer)).r-.5)*surfaceStrength:0.;
 frag=vec4(color*light*(1.+detail),1.);
}`;
const FRAGMENT_POLY=`#version 300 es
precision highp float;
in vec4 color;
out vec4 frag;
void main(){frag=color;}`;
const FACES=[
 {n:[0,0,1],points:[[-.5,-.5,1],[.5,-.5,1],[.5,.5,1],[-.5,.5,1]]},
 {n:[0,-1,0],points:[[-.5,-.5,0],[.5,-.5,0],[.5,-.5,1],[-.5,-.5,1]]},
 {n:[1,0,0],points:[[.5,-.5,0],[.5,.5,0],[.5,.5,1],[.5,-.5,1]]},
 {n:[0,1,0],points:[[.5,.5,0],[-.5,.5,0],[-.5,.5,1],[.5,.5,1]]},
 {n:[-1,0,0],points:[[-.5,.5,0],[-.5,-.5,0],[-.5,-.5,1],[-.5,.5,1]]},
 {n:[0,0,-1],points:[[-.5,-.5,0],[-.5,.5,0],[.5,.5,0],[.5,-.5,0]]}
];
const cube=new Float32Array(FACES.flatMap(({n,points},i)=>[0,1,2,0,2,3].flatMap(k=>[...points[k],...n,i===5?0:i])));
const colors=new Map();
function rgba(value){
 if(colors.has(value))return colors.get(value);
 let r=1,g=1,b=1,a=1;
 if(typeof value==='string'&&/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value)){r=parseInt(value.slice(1,3),16)/255;g=parseInt(value.slice(3,5),16)/255;b=parseInt(value.slice(5,7),16)/255;if(value.length===9)a=parseInt(value.slice(7,9),16)/255;}
 else if(typeof value==='string'&&value.startsWith('rgba(')){const v=value.slice(5,-1).split(',').map(Number);if(v.length===4&&v.every(Number.isFinite)){r=v[0]/255;g=v[1]/255;b=v[2]/255;a=v[3];}}
 const c=[r,g,b,a];if(colors.size<256)colors.set(value,c);return c;
}
function shader(gl,kind,source){const s=gl.createShader(kind);if(!s)throw Error('Graphics shader unavailable.');gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('Graphics shader unavailable.');}return s;}
function program(gl,vertex,fragment){
 let a,b,p;try{a=shader(gl,gl.VERTEX_SHADER,vertex);b=shader(gl,gl.FRAGMENT_SHADER,fragment);p=gl.createProgram();if(!p)throw Error('Graphics program unavailable.');gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Graphics program unavailable.');return p;}
 catch(e){if(p)gl.deleteProgram(p);throw e;}finally{if(a)gl.deleteShader(a);if(b)gl.deleteShader(b);}
}
function makeBackend(gl){
 const handles=[];let closed=false;const timer=createGpuTimer(gl);
 function release(h){const i=handles.findIndex(e=>e[0]===h);if(i<0)return;const [,del]=handles.splice(i,1)[0];try{del(h);}catch{}}
 function own(h,del){if(!h)throw Error('Graphics allocation unavailable.');handles.push([h,del]);return h;}
 function dispose(lost=false){if(closed)return;closed=true;timer.dispose(lost);if(!lost)for(const [h,del] of handles.reverse())try{del(h);}catch{}handles.length=0;}
 const buffer=()=>own(gl.createBuffer(),h=>gl.deleteBuffer(h)),vao=()=>own(gl.createVertexArray(),h=>gl.deleteVertexArray(h));
 const attrib=(location,size,stride,offset,divisor=0)=>{gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,stride,offset);if(divisor)gl.vertexAttribDivisor(location,divisor);};
 try{
  const boxProgram=own(program(gl,VERTEX_BOX,FRAGMENT_BOX),h=>gl.deleteProgram(h)),polyProgram=own(program(gl,VERTEX_POLY,FRAGMENT_POLY),h=>gl.deleteProgram(h));
  const boxVp=gl.getUniformLocation(boxProgram,'vp'),polyVp=gl.getUniformLocation(polyProgram,'vp'),mapLoc=gl.getUniformLocation(boxProgram,'surfaceMap'),strengthLoc=gl.getUniformLocation(boxProgram,'surfaceStrength'),layerLoc=gl.getUniformLocation(boxProgram,'materialLayer');
  const boxVao=vao(),base=buffer(),instances=buffer(),polyVao=vao(),polys=buffer();
  function configureTexture(handle){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,handle);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);}
  const neutralTexture=own(gl.createTexture(),h=>gl.deleteTexture(h));let texture=neutralTexture;configureTexture(neutralTexture);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R8,1,1,4,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,128]));
  gl.bindVertexArray(boxVao);gl.bindBuffer(gl.ARRAY_BUFFER,base);gl.bufferData(gl.ARRAY_BUFFER,cube,gl.STATIC_DRAW);
  attrib(0,3,28,0);attrib(1,3,28,12);attrib(2,1,28,24);
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);attrib(3,3,92,0,1);attrib(4,3,92,12,1);attrib(5,2,92,24,1);
  for(let i=0;i<5;i++)attrib(6+i,3,92,32+i*12,1);
  gl.bindVertexArray(polyVao);gl.bindBuffer(gl.ARRAY_BUFFER,polys);attrib(0,3,28,0);attrib(1,4,28,12);
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Graphics initialization unavailable.');
  let matrix=null,boxData=new Float32Array(23*256),meshGroups=new Map(),blocked=new Set(),assetState=null,detailReady=false,textureWanted=false,textureBytes=4,meshBytes=0,frameNo=0,uploads=0,quality=PRESETS.Auto,clip=null,stats=null,opaque=new Float32Array(7*2048),alpha=new Float32Array(7*512),bi=0,oi=0,ai=0,boxCapacity=0,polyCapacity=0;
  function grow(array,needed){if(needed<=array.length)return array;let size=array.length;while(size<needed)size*=2;const next=new Float32Array(size);next.set(array);return next;}
  function upload(data,used,isBox){
   if(!used)return;const needed=used*4,capacity=isBox?boxCapacity:polyCapacity;
   if(needed>capacity){let size=Math.max(4096,capacity);while(size<needed)size*=2;gl.bufferData(gl.ARRAY_BUFFER,size,gl.DYNAMIC_DRAW);if(isBox)boxCapacity=size;else polyCapacity=size;}
   gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,used);
  }
  function evict(name,group){meshGroups.delete(name);meshBytes-=group.bytes;release(group.vao);release(group.vertex);release(group.index);}
  function syncAssets(next){if(next===assetState)return;if(next?.model!==assetState?.model)blocked.clear();if(next?.surface!==assetState?.surface)textureWanted=false;assetState=next;}
  function updateTexture(){
   const surface=assetState?.surface,wanted=Boolean(quality.texture&&surface);if(wanted===textureWanted)return;textureWanted=wanted;detailReady=false;
   // Release the complete detailed allocation, including all mip levels.
   if(texture!==neutralTexture)release(texture);texture=neutralTexture;textureBytes=4;
   if(!wanted)return;
   let handle;
   try{handle=own(gl.createTexture(),h=>gl.deleteTexture(h));configureTexture(handle);const {size,pixels}=surface;gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.R8,size,size,4,0,gl.RED,gl.UNSIGNED_BYTE,pixels);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(gl.getError()!==gl.NO_ERROR)throw Error('Optional texture unavailable.');texture=handle;detailReady=true;textureBytes=4+Math.ceil(pixels.byteLength*4/3);}
   catch{release(handle);texture=neutralTexture;detailReady=false;}
  }
  function acquire(name){
   let group=meshGroups.get(name);if(group)return group;
   const model=assetState?.model?.[name];if(!model||blocked.has(name)||uploads>=2)return null;
   const bytes=model.vertices.byteLength+model.indices.byteLength;if(meshBytes+bytes>2*1024*1024)return null;
   uploads++;let v,b,i;
   try{v=vao();b=buffer();i=buffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW);attrib(0,3,28,0);attrib(1,3,28,12);attrib(2,1,28,24);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.indices,gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,instances);attrib(3,3,92,0,1);attrib(4,3,92,12,1);attrib(5,2,92,24,1);for(let j=0;j<5;j++)attrib(6+j,3,92,32+j*12,1);if(gl.getError()!==gl.NO_ERROR)throw Error('Optional model allocation unavailable.');group={vao:v,vertex:b,index:i,bytes,count:model.indices.length,data:new Float32Array(23*32),used:0,layer:0,last:frameNo};meshGroups.set(name,group);meshBytes+=bytes;return group;}
   catch{release(v);release(b);release(i);blocked.add(name);return null;}finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
  }
  function box(x,y,z,w,d,h,palette,angle=0,asset=false,material=0){
   if(![x,y,z,w,d,h,angle].every(Number.isFinite)||w<=0||d<=0||h<=0)return;
   const radius=Math.hypot(w,d,h)*.5,cz=z+h*.5;if(!clip.sphere(x,y,cz,radius)){stats.culled++;return;}
   const projected=clip.pixels(x,y,cz,radius,gl.drawingBufferHeight),name=asset===true?'study-detail':asset;
   // Approximate screen-size LOD: distant detail falls back to the original unit mesh.
   const detailed=asset&&projected>=quality.lod;const group=detailed?acquire(name):null;if(asset&&!group)stats.lod++;if(group)group.last=frameNo;
   let at=group?group.used:bi,data=group?group.data:boxData;data=grow(data,at+23);data.set([x,y,z,w,d,h,Math.cos(angle),Math.sin(angle)],at);
   const top=palette[0],side=palette[1]||top,other=palette[2]||side;
   const face=palette.length>=5?palette:[top,side,other,side,other];
   for(let i=0;i<5;i++){const c=rgba(face[i]);data.set(c.slice(0,3),at+8+i*3);}if(group){group.data=data;group.used+=23;group.layer=Math.max(0,Math.min(3,material|0));}else{boxData=data;bi+=23;}
  }
  function polygon(points,color){
   if(points.length<3)return;if(!clip.polygon(points)){stats.culled++;return;}const c=rgba(color),transparent=c[3]<1,needed=(points.length-2)*21;
   let dst=transparent?alpha:opaque,at=transparent?ai:oi;dst=grow(dst,at+needed);
   for(let j=1;j<points.length-1;j++)for(const p of [points[0],points[j],points[j+1]]){dst.set(p,at);dst.set(c,at+3);at+=7;}
   if(transparent){alpha=dst;ai=at;}else{opaque=dst;oi=at;}
  }
  function drawPoly(data,used,transparent=false){
   if(!used)return;gl.useProgram(polyProgram);gl.uniformMatrix4fv(polyVp,false,matrix);gl.bindVertexArray(polyVao);gl.bindBuffer(gl.ARRAY_BUFFER,polys);upload(data,used,false);
   if(transparent){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);}
   gl.drawArrays(gl.TRIANGLES,0,used/7);stats.draws++;stats.triangles+=used/21;
   if(transparent){gl.depthMask(true);gl.disable(gl.BLEND);}
  }
  return {syncAssets,begin(vp,background,settings){matrix=vp;quality=settings;clip=frustum(vp);frameNo++;uploads=0;const newGpuMs=timer.poll();stats={draws:0,triangles:0,culled:0,lod:0,newGpuMs};bi=oi=ai=0;for(const [name,group] of meshGroups){if(frameNo-group.last>180)evict(name,group);else group.used=0;}updateTexture();timer.start();const c=rgba(background);gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clearColor(c[0],c[1],c[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);},box,polygon,
   end(){
    drawPoly(opaque,oi);
    // Ground shadows blend before solid models; depth testing still clips overlaps.
    drawPoly(alpha,ai,true);
    if(bi||meshGroups.size){gl.useProgram(boxProgram);gl.uniformMatrix4fv(boxVp,false,matrix);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture);gl.uniform1i(mapLoc,0);gl.uniform1f(strengthLoc,detailReady?.24:0);gl.uniform1f(layerLoc,0);
     if(bi){gl.bindVertexArray(boxVao);gl.bindBuffer(gl.ARRAY_BUFFER,instances);upload(boxData,bi,true);gl.drawArraysInstanced(gl.TRIANGLES,0,36,bi/23);stats.draws++;stats.triangles+=12*bi/23;}
     for(const group of meshGroups.values())if(group.used){gl.uniform1f(layerLoc,group.layer);gl.bindVertexArray(group.vao);gl.bindBuffer(gl.ARRAY_BUFFER,instances);upload(group.data,group.used,true);gl.drawElementsInstanced(gl.TRIANGLES,group.count,gl.UNSIGNED_SHORT,0,group.used/23);stats.draws++;stats.triangles+=group.count/3*group.used/23;}
    }
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);timer.end();return {...stats,gpuMs:timer.value(),resident:meshGroups.size,assetBytes:meshBytes+textureBytes};
   },dispose};
 }catch(e){dispose();throw e;}
}
export function createGpuView(overlay){
 const assets=createStudyAssetSource(),graphics=createGraphicsControl();let settings=PRESETS.Auto,canvas=null,gl=null,backend=null,closed=false,failed=false,reported=false;
 function remove(){if(canvas){canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('webglcontextrestored',restored);canvas.remove();canvas=null;}}
 function hide(){if(canvas)canvas.style.display='none';}
 function lost(e){e.preventDefault();backend?.dispose(true);backend=null;hide();graphics.publish({renderer:'Canvas2D'});graphics.refresh();}
 function restored(){if(closed||failed||!gl)return;try{backend=makeBackend(gl);reported=false;}catch{fail();}}
 function fail(){if(failed)return;failed=true;display.dispose();assets.dispose();backend?.dispose(Boolean(gl?.isContextLost?.()));backend=null;hide();graphics.publish({renderer:'Canvas2D'});graphics.refresh();}
 try{
  if(!overlay.parentNode)throw Error('Missing graphics surface.');
  canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',display:'none',pointerEvents:'none'});
  // Insert below the original canvas; it remains the label layer and software fallback.
  overlay.parentNode.insertBefore(canvas,overlay);
  gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});
  if(!gl||typeof gl.drawArraysInstanced!=='function')throw Error('WebGL2 unavailable.');
  backend=makeBackend(gl);display.attach(overlay,gl);canvas.addEventListener('webglcontextlost',lost);canvas.addEventListener('webglcontextrestored',restored);
 }catch{failed=true;display.dispose();backend?.dispose();backend=null;remove();graphics.publish({renderer:'Canvas2D'});graphics.refresh();}
 function begin(matrix,background){
  if(closed)return false;settings=graphics.frame(display.scale,display.managed);if(failed||!backend||gl.isContextLost()){hide();graphics.publish({renderer:'Canvas2D'});return false;}
  try{const w=Math.max(1,Math.round(overlay.width*settings.scale)),h=Math.max(1,Math.round(overlay.height*settings.scale));if(!overlay.width||!overlay.height)return false;if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;assets.request();backend.syncAssets(assets.view());backend.begin(matrix,background,settings);canvas.style.display='block';return true;}catch{fail();return false;}
 }
 return {begin,quality:()=>settings,motion:t=>assets.motion(t),box(...a){backend?.box(...a);},polygon(...a){backend?.polygon(...a);},end(){if(!backend||gl.isContextLost()){hide();return false;}try{const stats=backend.end();display.finish();if(gl.isContextLost()){hide();return false;}if(!reported){reported=true;if(gl.getError()!==gl.NO_ERROR){fail();return false;}}graphics.publish({...stats,renderer:'WebGL 2',scale:settings.scale});return true;}catch{fail();return false;}},dispose(){if(closed)return;closed=true;display.dispose();graphics.dispose();assets.dispose();backend?.dispose(Boolean(gl?.isContextLost?.()));backend=null;remove();}};
}
// Preserve the exact Canvas2D projection for world labels and directional inputs.
export function orthographicMatrix(cx,cy,w,h,scale){
 const ax=2*scale/w,ay=2*scale/h,depth=1/Math.max(8,w/scale+h/scale+12);
 return new Float32Array([ax,0,0,0,0,-.76*ay,-.65*depth,0,0,.65*ay,-.76*depth,0,-cx*ax,cy*.76*ay,cy*.65*depth,1]);
}
export function perspectiveMatrix(cam,cos,sin,focal,w,h,near=30,far=12000){
 // clip x = view.x * 2f/w; clip y = view.y * 2f/h + .08*view.z.
 const fx=2*focal/w,fy=2*focal/h,a=(far+near)/(far-near),b=-2*far*near/(far-near);
 const vx=-cam.x,vy=cam.y*sin-cam.z*cos,vz=cam.y*cos+cam.z*sin;
 return new Float32Array([fx,0,0,0,0,-fy*sin-.08*cos,-a*cos,-cos,0,fy*cos-.08*sin,-a*sin,-sin,fx*vx,fy*vy+.08*vz,a*vz+b,vz]);
}
