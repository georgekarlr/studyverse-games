// Shared, preloaded transparent shell. Only uniforms change in gameplay.
const VERTEX=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 texcoord;
uniform mat4 vp;
uniform vec3 origin,scale,eye;
out vec2 uv;
out float rim;
void main(){
 vec3 world=origin+position*scale;
 vec3 N=normalize(normal/scale);
 rim=1.-clamp(dot(N,normalize(eye-world)),0.,1.);
 uv=texcoord;gl_Position=vp*vec4(world,1.);
}`;
const FRAGMENT=`#version 300 es
precision mediump float;
in vec2 uv;
in float rim;
uniform sampler2D mask;
uniform vec3 tint;
uniform float flow,pulse,flash;
out vec4 frag;
void main(){
 float pattern=texture(mask,vec2(uv.x+flow,uv.y)).r;
 float edge=rim*rim;
 float alpha=clamp((pattern*(.62+.38*rim)+.10*edge)*pulse+flash*.10*edge,0.,.55);
 vec3 color=mix(tint,vec3(1.),clamp(.23*edge+.18*flash,0.,.6));
 frag=vec4(color*alpha,alpha);
}`;
export function createTransparentShield(gl,scope,asset,compile,metrics){
 if(!asset)throw Error('Required shield graphics are missing.');
 const owned=[];const keep=x=>{owned.push(x);return x;};
 try{
  const program=keep(scope.program(compile(gl,VERTEX,FRAGMENT))),vao=keep(scope.vertexArray()),vbo=keep(scope.buffer()),ibo=keep(scope.buffer()),texture=keep(scope.texture());
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,asset.vertices,gl.STATIC_DRAW);
  for(const [location,size,offset] of [[0,3,0],[1,3,12],[2,2,24]]){gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,32,offset);}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,asset.indices,gl.STATIC_DRAW);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,asset.size,asset.size,0,gl.RED,gl.UNSIGNED_BYTE,asset.mask);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Required shield graphics unavailable.');
  const u=Object.fromEntries(['vp','origin','scale','eye','mask','tint','flow','pulse','flash'].map(k=>[k,gl.getUniformLocation(program,k)]));
  return {meshBytes:asset.vertices.byteLength+asset.indices.byteLength,textureBytes:Math.ceil(asset.size*asset.size*4/3),
   render(shells,vp,eye,restoreOpaqueState){if(!shells.length)return;
    gl.useProgram(program);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.uniform1i(u.mask,0);gl.uniformMatrix4fv(u.vp,false,vp);gl.uniform3fv(u.eye,eye);
    gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.frontFace(gl.CCW);
    try{for(const s of shells){
     const dx=(eye[0]-s.actor.x)/s.r,dy=(eye[1]-.035)/s.h,dz=(eye[2]-s.actor.z)/s.r;gl.cullFace(dy>=0&&dx*dx+dy*dy+dz*dz<1?gl.FRONT:gl.BACK);
     gl.uniform3f(u.origin,s.actor.x,.035,s.actor.z);gl.uniform3f(u.scale,s.r,s.h,s.r);gl.uniform3fv(u.tint,s.tint);
     gl.uniform1f(u.flow,s.reducedMotion?0:s.t*.035%1);gl.uniform1f(u.pulse,s.reducedMotion?1:.94+.06*Math.sin(s.t*2.2));gl.uniform1f(u.flash,s.flash);
     gl.drawElements(gl.TRIANGLES,asset.indices.length,gl.UNSIGNED_SHORT,0);metrics.draw(asset.indices.length);
    }}finally{gl.cullFace(gl.BACK);gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);restoreOpaqueState();}
   }};
 }catch(error){for(const h of owned.reverse())scope.release(h);throw error;}
 finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);}
}
