// Reject whole groups before pose sampling. PlayCanvas also culls the
// resulting meshes against the active camera before rendering.
export function createVisibility(){
  const planes=new Float32Array(24);
  function update(m){
    for(let i=0;i<6;i++){
      const axis=i>>1,sign=i%2?-1:1,k=i*4;
      for(let j=0;j<4;j++)planes[k+j]=m[4*j+3]+sign*m[4*j+axis];
      const length=Math.hypot(planes[k],planes[k+1],planes[k+2])||1;
      for(let j=0;j<4;j++)planes[k+j]/=length;
    }
  }
  function visibleSphere(x,y,z,r){
    for(let i=0;i<24;i+=4){
      if(x*planes[i]+y*planes[i+1]+z*planes[i+2]+planes[i+3]<-r)return false;
    }
    return true;
  }
  function visibleBox(box){
    if(!box)return true;
    const {min,max}=box;
    for(let i=0;i<24;i+=4){
      let d=planes[i+3];
      for(let j=0;j<3;j++)d+=planes[i+j]*(planes[i+j]<0?min[j]:max[j]);
      if(d<0)return false;
    }
    return true;
  }
  function visibleActor(m,r){
    return visibleSphere(m[12],m[13],m[14],r*Math.max(Math.hypot(m[0],m[1],m[2]),
      Math.hypot(m[4],m[5],m[6]),Math.hypot(m[8],m[9],m[10])));
  }
  return {update,visibleActor,visibleBox,visibleSphere};
}
