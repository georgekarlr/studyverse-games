// Shared by the independently importable WebGL games. One renderer per sandbox.
import * as sdk from 'studyverse/sdk';

// Optional edge-directed filter. The normal path allocates no extra GPU targets.
// The HTML interface is outside this pass, so labels and controls remain sharp.
function edgePass(gl){
  const vs=`#version 300 es
  out vec2 uv;
  void main(){
    uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
    gl_Position=vec4(uv*2.-1.,0.,1.);
  }`;
  const fs=`#version 300 es
  precision highp float;
  uniform sampler2D scene;
  uniform vec2 pixel;
  uniform bool highDetail;
  in vec2 uv;
  out vec4 color;
  float luma(vec3 rgb){return dot(rgb,vec3(.299,.587,.114));}
  void main(){
    vec3 base=texture(scene,uv).rgb;
    vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
    float n=luma(texture(scene,uv+dy).rgb),s=luma(texture(scene,uv-dy).rgb);
    float e=luma(texture(scene,uv+dx).rgb),w=luma(texture(scene,uv-dx).rgb);
    vec2 axis=vec2(n-s,w-e);
    float contrast=max(abs(axis.x),abs(axis.y));
    if(contrast<.055){color=vec4(base,1.);return;}
    vec2 stepUV=pixel*axis/contrast;
    vec3 filtered=.5*(texture(scene,uv+.5*stepUV).rgb+texture(scene,uv-.5*stepUV).rgb);
    if(highDetail){
      vec3 wide=filtered*.5+.25*(texture(scene,uv+1.25*stepUV).rgb+texture(scene,uv-1.25*stepUV).rgb);
      float m=luma(wide);
      if(m>=min(min(n,s),min(e,w)) && m<=max(max(n,s),max(e,w)))filtered=wide;
    }
    color=vec4(mix(base,filtered,smoothstep(.055,.22,contrast)),1.);
  }`;
  let program=null,texture=null,target=null,depth=null,width=0,height=0;
  function dispose(){
    if(target)gl.deleteFramebuffer(target);
    if(depth)gl.deleteRenderbuffer(depth);
    if(texture)gl.deleteTexture(texture);
    if(program)gl.deleteProgram(program);
  }
  try{
    program=gl.createProgram();
    for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const shader=gl.createShader(kind);
      if(!shader)throw Error('Graphics resources unavailable.');
      try{gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);}
      finally{gl.deleteShader(shader);}
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Edge filtering unavailable.');
    texture=gl.createTexture();
    target=gl.createFramebuffer();
    depth=gl.createRenderbuffer();
    if(!texture||!target||!depth)throw Error('Graphics resources unavailable.');
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const pixel=gl.getUniformLocation(program,'pixel'),detail=gl.getUniformLocation(program,'highDetail');
    // Render directly into the filter input. Only resize the attachments
    // when the platform changes the actual backing resolution.
    function begin(){
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      if(!w||!h)return false;
      gl.bindFramebuffer(gl.FRAMEBUFFER,target);
      if(width!==w||height!==h){
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
        gl.bindTexture(gl.TEXTURE_2D,null);
        gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
        gl.bindRenderbuffer(gl.RENDERBUFFER,null);
        if(gl.getError()!==gl.NO_ERROR||gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
          throw Error('Edge filter allocation failed.');
        }
        width=w;height=h;
      }
      return true;
    }
    const depthOnly=[gl.DEPTH_ATTACHMENT];
    function draw(high){
      // Depth is never sampled by the full-screen pass.
      gl.invalidateFramebuffer(gl.FRAMEBUFFER,depthOnly);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
      try{
        gl.useProgram(program);gl.uniform2f(pixel,1/width,1/height);gl.uniform1i(detail,high?1:0);
        gl.drawArrays(gl.TRIANGLES,0,3);
      }finally{
        gl.enable(gl.DEPTH_TEST);gl.bindTexture(gl.TEXTURE_2D,null);
      }
    }
    return {begin,draw,dispose,bytes:()=>width*height*8};
  }catch(error){dispose();throw error;}
}

function createDisplay(){
  let clock=null,viewport=null,unsubscribe=null,gl=null,filter=null,canvas=null;
  let ready=true,running=false,demand=false,scale=1,shadow=null,aa=null;
  let filtering=false;
  function lost(){filter=null;filtering=false;}
  function dispose(){
    clock?.dispose();viewport?.dispose();unsubscribe?.();
    canvas?.removeEventListener('webglcontextlost',lost);
    if(filter&&!gl.isContextLost())filter.dispose();
    filter=clock=viewport=unsubscribe=gl=canvas=null;
    running=demand=filtering=false;ready=true;scale=1;shadow=aa=null;
  }
  function attach(element,context,shadows=false){
    dispose();canvas=element;gl=context;
    canvas.addEventListener('webglcontextlost',lost);
    if(sdk.observeViewport){
      // The game applies device DPR and hardware limits once, after scaling.
      viewport=sdk.observeViewport(element,size=>{scale=size.dpr;},{maxDpr:1,maxDimension:8192});
    }
    // Grant one draw per SDK tick. Movement, collisions and the study clock
    // stay on the original update loop even when the user caps presentation.
    if(sdk.createLoop)clock=sdk.createLoop(()=>{
      if(!demand){clock.stop();running=false;}
      demand=false;ready=true;
    },{emitTelemetry:false});
    if(sdk.registerGraphicsEffects){
      const effects={antiAliasing(level){
        aa=level;
        if(!aa||aa==='off'){filter?.dispose();filter=null;}
      }};
      if(shadows)effects.shadows=level=>{shadow=level;};
      unsubscribe=sdk.registerGraphicsEffects(effects);
    }
  }
  function due(){
    if(!clock)return true;
    demand=true;
    if(!running){running=true;clock.start();ready=true;}
    if(!ready)return false;
    ready=false;return true;
  }
  function begin(){
    if(!aa||aa==='off'||!gl||gl.isContextLost())return;
    try{
      if(!filter)filter=edgePass(gl);
      filtering=filter.begin();
    }catch{
      // Fall back before clearing or drawing, so the same frame is visible.
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      filter?.dispose();filter=null;filtering=false;aa=null;
    }
  }
  function finish(){
    if(!filtering)return false;
    filter.draw(aa==='high');
    filtering=false;
    return true;
  }
  function cancel(){
    if(!filtering)return;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    filtering=false;
  }
  return {attach,dispose,due,begin,finish,cancel,get scale(){return scale;},get shadow(){return shadow;},
    get bytes(){return filter?.bytes()||0;},get managed(){return !!viewport;}};
}
export const display=createDisplay();
