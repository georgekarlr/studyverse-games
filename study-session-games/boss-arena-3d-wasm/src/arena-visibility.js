// Conservative world-space AABBs and spheres; visibility only, never simulation.
export function meshBounds(mesh){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<mesh.vertices.length;i+=6)for(let k=0;k<3;k++){const v=mesh.vertices[i+k];min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);}
 return {min,max};
}
export function sceneryBounds(commands,geometry,cache=new Map()){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const c of commands){const b=geometry[c.shape],m=c.m||c.base;if(!b||!m)return null;
  let box=cache.get(c.shape);if(!box){box=meshBounds(b);cache.set(c.shape,box);}
  for(let j=0;j<8;j++){
   const x=(j&1?box.max:box.min)[0],y=(j&2?box.max:box.min)[1],z=(j&4?box.max:box.min)[2];
   for(let k=0;k<3;k++){const v=m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12];min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);}
  }
 }
 return min.every(Number.isFinite)&&max.every(Number.isFinite)?{min,max}:null;
}
