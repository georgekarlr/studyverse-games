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
export function createFrustum(){
 const planes=Array.from({length:6},()=>new Float32Array(4)),lengths=new Float32Array(6);
 return {
  update(m){for(let i=0;i<6;i++){const axis=i>>1,sign=i%2?-1:1,p=planes[i];for(let k=0;k<4;k++)p[k]=m[k*4+3]+sign*m[k*4+axis];lengths[i]=Math.hypot(p[0],p[1],p[2]);}},
  visibleSphere(x,y,z,r){for(let i=0;i<6;i++){const p=planes[i];if(p[0]*x+p[1]*y+p[2]*z+p[3]<-r*lengths[i]-.001)return false;}return true;},
  visible(box){if(!box)return true;for(const p of planes){const x=p[0]>=0?box.max[0]:box.min[0],y=p[1]>=0?box.max[1]:box.min[1],z=p[2]>=0?box.max[2]:box.min[2];if(p[0]*x+p[1]*y+p[2]*z+p[3]<-.001)return false;}return true;}
 };
}
