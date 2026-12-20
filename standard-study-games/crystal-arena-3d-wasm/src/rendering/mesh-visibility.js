import {OBJECTS} from './asset-manifest.js';
// Conservative bounding spheres include rotated/scaled rigid mesh extents.
export function meshRadii(meshes){return new Map(Object.entries(meshes).map(([name,m])=>[name,m.radius]));}
export function sphere(c,radii,out={}){out.x=c.x;out.y=c.y;out.z=c.z;out.r=(radii.get(c.mesh)||2)*Math.max(Math.abs(c.sx),Math.abs(c.sy),Math.abs(c.sz));return out;}
export function unionBounds(commands,radii){
 if(!commands.length)return null;let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const c of commands){const b=sphere(c,radii),p=[b.x,b.y,b.z];for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]-b.r);max[i]=Math.max(max[i],p[i]+b.r);}}
 const p=min.map((v,i)=>(v+max[i])*.5);return {x:p[0],y:p[1],z:p[2],r:Math.hypot(...max.map((v,i)=>v-p[i]))};
}
export function chooseMesh(c,meshes,lowDetail){
 if(!lowDetail)return c.mesh;
 const low=c.mesh+'Low';
 return Object.hasOwn(meshes,low)?low:c.mesh;
}
export const castsShadow=name=>OBJECTS[name]?.shadow===true;
