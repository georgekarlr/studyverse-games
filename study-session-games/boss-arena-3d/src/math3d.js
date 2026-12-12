// Frame-local scratch buffers: every result stays valid until endMatrixFrame.
const pool=[];let cursor=0,active=false;
export function beginMatrixFrame(){cursor=0;active=true;}
export function endMatrixFrame(){active=false;cursor=0;}
function matrix(){if(!active)return new Float32Array(16);return pool[cursor]||(pool[cursor]=new Float32Array(16));}
function take(){const out=matrix();if(active)cursor++;return out;}
export function multiply(a,b){
  const out=take();
  if(a[3]===0&&a[7]===0&&a[11]===0&&a[15]===1&&b[3]===0&&b[7]===0&&b[11]===0&&b[15]===1){
    for(let c=0;c<4;c++){const k=c*4,x=b[k],y=b[k+1],z=b[k+2],w=b[k+3];for(let r=0;r<3;r++)out[k+r]=a[r]*x+a[r+4]*y+a[r+8]*z+a[r+12]*w;out[k+3]=w;}return out;
  }
  for(let c=0;c<4;c++)for(let r=0;r<4;r++){let sum=0;for(let k=0;k<4;k++)sum+=a[k*4+r]*b[c*4+k];out[c*4+r]=sum;}
  return out;
}
export function transform(x,y,z,sx=1,sy=1,sz=1,ry=0,rx=0,rz=0){
  if(!ry&&!rx&&!rz){const out=take();out.fill(0);out[0]=sx;out[5]=sy;out[10]=sz;out[12]=x;out[13]=y;out[14]=z;out[15]=1;return out;}
  const cy=ry?Math.cos(ry):1,s=ry?Math.sin(ry):0,cx=rx?Math.cos(rx):1,t=rx?Math.sin(rx):0,cz=rz?Math.cos(rz):1,u=rz?Math.sin(rz):0;
  // T * Ry * Rx * Rz * S, expanded to avoid four matrices and three products.
  const out=take();
  out[0]=(cy*cz+s*t*u)*sx;out[1]=cx*u*sx;out[2]=(-s*cz+cy*t*u)*sx;out[3]=0;
  out[4]=(-cy*u+s*t*cz)*sy;out[5]=cx*cz*sy;out[6]=(s*u+cy*t*cz)*sy;out[7]=0;
  out[8]=s*cx*sz;out[9]=-t*sz;out[10]=cy*cx*sz;out[11]=0;out[12]=x;out[13]=y;out[14]=z;out[15]=1;return out;
}
// Allocation-free view/projection calculation within the frame pool.
export function viewProjection(eye,target,aspect){
 const ex=eye[0],ey=eye[1],ez=eye[2],dx=ex-target[0],dy=ey-target[1],dz=ez-target[2],n=Math.hypot(dx,dy,dz)||1,zx=dx/n,zy=dy/n,zz=dz/n;
 const h=Math.hypot(zz,zx)||1,xx=zz/h,xz=-zx/h,yx=zy*xz,yy=zz*xx-zx*xz,yz=-zy*xx;
 const v=take();v[0]=xx;v[1]=yx;v[2]=zx;v[3]=0;v[4]=0;v[5]=yy;v[6]=zy;v[7]=0;v[8]=xz;v[9]=yz;v[10]=zz;v[11]=0;v[12]=-(xx*ex+xz*ez);v[13]=-(yx*ex+yy*ey+yz*ez);v[14]=-(zx*ex+zy*ey+zz*ez);v[15]=1;
 const p=take();p.fill(0);const f=1/Math.tan(Math.PI/6),near=.1,far=100;p[0]=f/aspect;p[5]=f;p[10]=(far+near)/(near-far);p[11]=-1;p[14]=2*far*near/(near-far);return multiply(p,v);
}
