import {OBJECTS} from './asset-manifest.js';
// Conservative bounding spheres include rotated/scaled rigid mesh extents.
export function meshRadii(meshes){return new Map(Object.entries(meshes).map(([name,m])=>[name,m.radius]));}
export function sphere(c,radii,out={}){out.x=c.x;out.y=c.y;out.z=c.z;out.r=(radii.get(c.mesh)||2)*Math.max(Math.abs(c.sx),Math.abs(c.sy),Math.abs(c.sz));return out;}
export function unionBounds(commands,radii){
 if(!commands.length)return null;let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const c of commands){const b=sphere(c,radii),p=[b.x,b.y,b.z];for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]-b.r);max[i]=Math.max(max[i],p[i]+b.r);}}
 const p=min.map((v,i)=>(v+max[i])*.5);return {x:p[0],y:p[1],z:p[2],r:Math.hypot(...max.map((v,i)=>v-p[i]))};
}
// Reusable frustum avoids allocating planes for every rendered frame.
export function createFrustum(){
 const planes=new Float64Array(24);
 function update(vp){let i=0;for(let a=0;a<3;a++)for(const s of [-1,1]){const x=vp[3]+s*vp[a],y=vp[7]+s*vp[4+a],z=vp[11]+s*vp[8+a],w=vp[15]+s*vp[12+a],n=Math.hypot(x,y,z)||1;planes[i++]=x/n;planes[i++]=y/n;planes[i++]=z/n;planes[i++]=w/n;}}
 function visible(b){if(!b)return true;for(let i=0;i<24;i+=4)if(planes[i]*b.x+planes[i+1]*b.y+planes[i+2]*b.z+planes[i+3]<-b.r)return false;return true;}
 return {update,visible};
}
export function frustum(vp){const f=createFrustum();f.update(vp);return f.visible;}
export function chooseMesh(c,meshes,radii,config,vp,height,bounds){
 const low=c.mesh+'Low';if(!Object.hasOwn(meshes,low))return c.mesh;
 if(!vp)return config.staticLow?low:c.mesh;
 const b=bounds||sphere(c,radii),w=vp[3]*c.x+vp[7]*c.y+vp[11]*c.z+vp[15];if(w<=b.r)return c.mesh;
 const pixels=b.r*Math.abs(vp[5])*height/Math.max(.1,w-b.r);
 return pixels<config.lod?low:c.mesh;
}
export const castsShadow=name=>OBJECTS[name]?.shadow===true;
