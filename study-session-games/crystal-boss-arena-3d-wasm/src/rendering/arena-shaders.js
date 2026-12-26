// Both backends consume the same authored vertices, poses and GL-space matrices.
export const ARENA_SHADER=`
struct Frame {
 vp: mat4x4f,
 light: mat4x4f,
 eye: vec4f,
}
@group(0) @binding(0) var<uniform> scene: Frame;
@group(1) @binding(0) var<storage,read> rows: array<vec4f>;
@group(2) @binding(0) var atlas: texture_2d_array<f32>;
@group(2) @binding(1) var linearRepeat: sampler;
@group(2) @binding(2) var shadowMap: texture_depth_2d;

struct Vertex {
 @location(0) pos: vec3f,
 @location(1) normal: vec3f,
 @location(2) local: vec3f,
 @location(3) part: f32,
 @location(4) id: u32,
}
struct Surface {
 @builtin(position) position: vec4f,
 @location(0) world: vec3f,
 @location(1) normal: vec3f,
 @location(2) local: vec3f,
 @location(3) @interpolate(flat) color: vec3f,
 @location(4) @interpolate(flat) material: vec3f,
}
fn rotateY(v:vec3f,cs:vec2f)->vec3f {
 return vec3f(cs.x*v.x+cs.y*v.z,v.y,cs.x*v.z-cs.y*v.x);
}
fn clipSpace(p:vec4f)->vec4f {
 return vec4f(p.xy,(p.z+p.w)*0.5,p.w);
}
fn point(v:Vertex,start:u32,part:u32)->vec3f {
 let p=vec4f(v.pos,1.0);
 let a=rows[start];
 let b=rows[start+1u];
 let moved=vec3f(dot(rows[part],p),dot(rows[part+1u],p),dot(rows[part+2u],p));
 return a.xyz+rotateY(moved*vec3f(a.w,b.xy),b.zw);
}
@vertex fn shadowVertex(v:Vertex)->@builtin(position) vec4f {
 let start=v.id*u32(rows[0].x)+1u;
 let part=start+3u+u32(v.part)*8u;
 return clipSpace(scene.light*vec4f(point(v,start,part),1.0));
}
@vertex fn mainVertex(v:Vertex)->Surface {
 let start=v.id*u32(rows[0].x)+1u;
 let part=start+3u+u32(v.part)*8u;
 let n=vec4f(v.normal,0.0);
 let first=rows[start];
 let second=rows[start+1u];
 let tint=rows[start+2u];
 let norm=vec3f(dot(rows[part+3u],n),dot(rows[part+4u],n),dot(rows[part+5u],n));
 let col=rows[part+6u];
 var s:Surface;
 s.world=point(v,start,part);
 s.normal=normalize(rotateY(norm/vec3f(first.w,second.xy),second.zw));
 s.local=v.local;
 s.color=col.rgb*tint.rgb;
 s.material=vec3f(col.w+tint.w,rows[part+7u].xy);
 s.position=clipSpace(scene.vp*vec4f(s.world,1.0));
 return s;
}
fn visibility(world:vec3f,diff:f32)->f32 {
 if(scene.eye.w==0.0){return 1.0;}
 let q=scene.light*vec4f(world,1.0);
 let p=q.xyz/q.w*vec3f(0.5,-0.5,0.5)+vec3f(0.5);
 if(any(p<vec3f(0.0))||any(p>vec3f(1.0))){return 1.0;}
 let dims=vec2i(textureDimensions(shadowMap));
 let pixel=vec2i(p.xy*vec2f(dims));
 let depth=p.z-max(0.0007,0.0025*(1.0-diff));
 let radius=select(0,1,scene.eye.w>1.0);
 var sum=0.0;
 for(var x=-radius;x<=radius;x++){
  for(var y=-radius;y<=radius;y++){
   let at=clamp(pixel+vec2i(x,y),vec2i(0),dims-vec2i(1));
   sum+=select(0.0,1.0,depth<=textureLoad(shadowMap,at,0));
  }
 }
 return sum/select(1.0,9.0,radius==1);
}
@fragment fn shade(s:Surface)->@location(0) vec4f {
 let n=normalize(s.normal);
 let lightDir=normalize(vec3f(-0.48,0.84,0.34));
 let viewDir=normalize(scene.eye.xyz-s.world);
 let halfDir=normalize(lightDir+viewDir);
 let diff=max(dot(n,lightDir),0.0);
 let a=abs(n);
 let side=select(s.local.xy,s.local.zy,a.x>a.z)*1.6;
 let uv=select(side,s.world.xz*0.55,a.y>max(a.x,a.z));
 let g=textureSample(atlas,linearRepeat,uv,i32(round(s.material.z))).r;
 let vis=visibility(s.world,diff);
 let rough=clamp(0.82-s.material.y*0.54+(g-0.5)*0.12,0.15,0.92);
 let spec=pow(max(dot(n,halfDir),0.0),mix(12.0,96.0,1.0-rough))*s.material.y*0.65*vis;
 var seam=0.0;
 if(s.material.z<0.5&&n.y>0.9&&s.world.y<0.03){
  let tile=abs(fract(s.world.xz*0.49+vec2f(0.5))-vec2f(0.5));
  seam=smoothstep(0.478,0.497,max(tile.x,tile.y))*0.20;
 }
 let rim=pow(max(0.0,1.0-max(dot(n,viewDir),0.0)),3.0);
 let base=s.color*(0.32+diff*0.68*mix(0.30,1.0,vis)+(g-0.5)*0.32-seam)
  +vec3f(spec)+s.color*s.material.x*0.62+vec3f(0.08,0.15,0.22)*rim*0.33;
 let fog=smoothstep(32.0,90.0,length(scene.eye.xyz-s.world));
 return vec4f(mix(base,vec3f(0.07,0.11,0.16),fog*0.42),1.0);
}
`;

export const EDGE_SHADER=`
@group(0) @binding(0) var image: texture_2d<f32>;
@group(0) @binding(1) var bilinear: sampler;
@group(0) @binding(2) var<uniform> high: u32;
@vertex fn triangle(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 let p=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return vec4f(p*2.0-vec2f(1.0),0.0,1.0);
}
fn pixel(uv:vec2f)->vec3f {return textureSampleLevel(image,bilinear,uv,0.0).rgb;}
fn luma(uv:vec2f)->f32 {return dot(pixel(uv),vec3f(0.299,0.587,0.114));}
@fragment fn edge(@builtin(position) p:vec4f)->@location(0) vec4f {
 let size=vec2f(textureDimensions(image));
 let uv=p.xy/size;
 let dx=vec2f(1.0,0.0)/size;
 let dy=vec2f(0.0,1.0)/size;
 let axis=vec2f(luma(uv+dy)-luma(uv-dy),luma(uv-dx)-luma(uv+dx));
 let contrast=max(abs(axis.x),abs(axis.y));
 let base=pixel(uv);
 if(contrast<0.055){return vec4f(base,1.0);}
 let delta=axis/(contrast*size);
 var filtered=0.5*(pixel(uv+0.5*delta)+pixel(uv-0.5*delta));
 if(high==1u){
  let wide=filtered*0.5+0.25*(pixel(uv+1.25*delta)+pixel(uv-1.25*delta));
  let m=dot(wide,vec3f(0.299,0.587,0.114));
  let a=luma(uv+dy);let b=luma(uv-dy);let c=luma(uv+dx);let d=luma(uv-dx);
  if(m>=min(min(a,b),min(c,d))&&m<=max(max(a,b),max(c,d))){filtered=wide;}
 }
 return vec4f(mix(base,filtered,smoothstep(0.055,0.22,contrast)),1.0);
}
`;
