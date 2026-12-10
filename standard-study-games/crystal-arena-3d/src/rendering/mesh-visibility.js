// Conservative bounding spheres include rotated/scaled rigid mesh extents.
export function meshRadii(meshes){const out=new Map();for(const [name,m] of Object.entries(meshes)){let r=0;for(let i=0;i<m.vertices.length;i+=6)r=Math.max(r,Math.hypot(m.vertices[i],m.vertices[i+1],m.vertices[i+2]));out.set(name,r);}return out;}
export function sphere(c,radii){return {x:c.x,y:c.y,z:c.z,r:(radii.get(c.mesh)||2)*Math.max(Math.abs(c.sx),Math.abs(c.sy),Math.abs(c.sz))};}
export function unionBounds(commands,radii){
 if(!commands.length)return null;let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const c of commands){const b=sphere(c,radii),p=[b.x,b.y,b.z];for(let i=0;i<3;i++){min[i]=Math.min(min[i],p[i]-b.r);max[i]=Math.max(max[i],p[i]+b.r);}}
 const p=min.map((v,i)=>(v+max[i])*.5);return {x:p[0],y:p[1],z:p[2],r:Math.hypot(...max.map((v,i)=>v-p[i]))};
}
export function frustum(vp){
 const planes=[];for(let a=0;a<3;a++)for(const s of [-1,1]){const p=[vp[3]+s*vp[a],vp[7]+s*vp[4+a],vp[11]+s*vp[8+a],vp[15]+s*vp[12+a]],n=Math.hypot(p[0],p[1],p[2])||1;planes.push(p.map(x=>x/n));}
 return b=>!b||planes.every(p=>p[0]*b.x+p[1]*b.y+p[2]*b.z+p[3]>=-b.r);
}
export function chooseMesh(c,meshes,radii,config,vp,height){
 const low=c.mesh+'Low';if(!Object.hasOwn(meshes,low))return c.mesh;
 if(!vp)return config.staticLow?low:c.mesh;
 const b=sphere(c,radii),w=vp[3]*c.x+vp[7]*c.y+vp[11]*c.z+vp[15];if(w<=b.r)return c.mesh;
 const pixels=b.r*Math.abs(vp[5])*height/Math.max(.1,w-b.r);
 return pixels<config.lod?low:c.mesh;
}
export const castsShadow=name=>!['disc','ring','facet','reliefSeal','reliefSealLow'].includes(name);
