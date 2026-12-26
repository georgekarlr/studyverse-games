// Keep ground response independent of eye position. The arena slab receives
// light but is excluded from the depth pass to avoid self-shadowing the floor.
export function terrainKind(name){
 if(name.startsWith('platform'))return 1;
 return /^(floorSeal|floorFacet|goldRing|collectionRing|startRing|shadow)/.test(name)?2:0;
}

const resolutions={off:0,low:512,medium:1024,high:1536};
export function shadowPlan(base,override,profile){
 const automatic=!override&&base.automatic!==false;
 let shadow=resolutions[override]??base.shadow;
 if(automatic&&profile?.tier==='low')shadow=Math.min(shadow,512);
 const interval=automatic?Math.max(base.shadowEvery,profile?.shadowInterval??1):base.shadowEvery;
 return {shadow,contacts:override!=='off',shadowEvery:override==='high'||override==='medium'?1:
  override==='low'?Math.max(2,interval):interval,
  shadowMode:!shadow?0:shadow<=512?1:shadow<=1024?2:3};
}

// A blink, respawn or discontinuous move needs a current shadow immediately.
// A skipped shadow tick must not advance the saved light-space position.
export function createShadowClock(){
 let x=NaN,z=NaN;
 function remember(player){x=player.x;z=player.z;}
 return function cadence(config,player){
  if(!config.shadow){x=z=NaN;return;}
  const jump=(player.x-x)**2+(player.z-z)**2;
  if(!(jump<1))config.shadowEvery=1;
  config.rememberShadow=remember;config.shadowPlayer=player;
 };
}

export function removeContactMeshes(commands){
 let end=0;
 for(let i=0;i<commands.length;i++)if(commands[i].mesh!=='shadow')commands[end++]=commands[i];
 commands.length=end;
}

// The authored floor batches have at most 32 instances. Keep their order
// stable and only repack WebGL data when the visible set actually changes.
export function createFloorFilter(frustum,radii,upload){
 const groups=[],previous=new Float64Array(16);
 let valid=false,hidden=0;
 function reset(){groups.length=0;hidden=0;valid=false;}
 function add(batch,items){
  if(items.length>32)throw Error('Floor instance capacity exceeded.');
  groups.push({batch,items,visible:[],mask:null});
 }
 function update(vp,height,lod){
  if(valid){
   let i=0;while(i<16&&vp[i]===previous[i])i++;
   if(i===16)return hidden;
  }
  previous.set(vp);valid=true;hidden=0;
  for(const group of groups){
   const {items,batch,visible}=group;
   const count=frustum.classify(items,0,radii,height,lod);
   let mask=0;
   for(let i=0;i<count;i++)if(frustum.result(i)&1)mask|=1<<i;
   if(mask!==group.mask){
    visible.length=0;
    for(let i=0;i<count;i++)if(mask&(1<<i))visible.push(items[i]);
    upload(batch,visible);group.mask=mask;
   }
   hidden+=items.length-visible.length;
  }
  return hidden;
 }
 return {add,reset,update};
}

export const CRYSTAL_FRAGMENT=`#version 300 es
precision highp float;
in vec3 world,n,local;
flat in vec3 color,material;
flat in float terrain;
uniform vec3 eye;
uniform highp sampler2DArray atlas;
uniform highp sampler2DShadow shadowDepth;
uniform mat4 lightVP;
uniform int shadowMode;
out vec4 frag;
float shadow(float diff){
 if(shadowMode==0||diff<=0.)return 1.;
 vec4 q=lightVP*vec4(world,1.);
 vec3 p=q.xyz/q.w*.5+.5;
 if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return 1.;
 vec2 texel=1./vec2(textureSize(shadowDepth,0));
 float receiver=p.z-max(.00035,(.38+1.5*(1.-diff))*texel.x);
 if(shadowMode==1)return textureLod(shadowDepth,vec3(p.xy,receiver),0.);
 vec2 offset=texel*(shadowMode==2 ? .55 : .9);
 float sum=textureLod(shadowDepth,vec3(p.xy+offset,receiver),0.)
          +textureLod(shadowDepth,vec3(p.xy-offset,receiver),0.);
 if(shadowMode==2)return sum*.5;
 offset.y=-offset.y;
 return (sum+textureLod(shadowDepth,vec3(p.xy+offset,receiver),0.)
            +textureLod(shadowDepth,vec3(p.xy-offset,receiver),0.))*.25;
}
void main(){
 vec3 N=normalize(n),L=normalize(vec3(-.48,.84,.34));
 float diff=max(dot(N,L),0.);
 vec3 a=abs(N);
 vec2 uv=a.y>max(a.x,a.z)?world.xz*.55:a.x>a.z?local.zy*1.6:local.xy*1.6;
 float grain=texture(atlas,vec3(uv,material.z)).r-.5;
 // Measure the continuous coordinates before wrapping them. Each axis
 // loses contrast separately as its tile spacing falls below a pixel.
 vec2 coord=world.xz*.49;
 vec2 width=max(fwidth(coord),vec2(.0001));
 float vis=shadow(diff);
 vec3 fill=mix(vec3(.29,.255,.24),vec3(.345,.38,.43),N.y*.5+.5);
 vec3 lit=color*(fill+vec3(1.,.965,.90)*diff*.64*mix(.24,1.,vis)+grain*.28+material.x*.62);
 if(terrain>.5){
  if(terrain<1.5&&N.y>.9&&world.y<.03&&material.z<.5){
   vec2 d=abs(fract(coord)-.5);
   vec2 coverage=clamp((vec2(.0125)-d)/width+.5,0.,1.);
   coverage*=min(vec2(1.),vec2(.025)/width)*(1.-smoothstep(vec2(.12),vec2(.6),width));
   lit*=1.-max(coverage.x,coverage.y)*.19;
  }
  frag=vec4(lit,1.);return;
 }
 vec3 V=normalize(eye-world);
 float rough=clamp(.82-material.y*.54+grain*.12,.15,.92);
 float spec=pow(max(dot(N,normalize(L+V)),0.),mix(12.,96.,1.-rough))*material.y*.65*vis;
 float rim=clamp(1.-dot(N,V),0.,1.);
 lit+=vec3(1.,.93,.82)*spec+vec3(.08,.15,.22)*rim*rim*rim*.33;
 float fog=smoothstep(32.,90.,length(eye-world));
 frag=vec4(mix(lit,vec3(.07,.11,.16),fog*.42),1.);
}`;
