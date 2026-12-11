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
  const cy=Math.cos(ry),s=Math.sin(ry),cx=Math.cos(rx),t=Math.sin(rx),cz=Math.cos(rz),u=Math.sin(rz);
  // T * Ry * Rx * Rz * S, expanded to avoid four matrices and three products.
  const out=take();
  out[0]=(cy*cz+s*t*u)*sx;out[1]=cx*u*sx;out[2]=(-s*cz+cy*t*u)*sx;out[3]=0;
  out[4]=(-cy*u+s*t*cz)*sy;out[5]=cx*cz*sy;out[6]=(s*u+cy*t*cz)*sy;out[7]=0;
  out[8]=s*cx*sz;out[9]=-t*sz;out[10]=cy*cx*sz;out[11]=0;out[12]=x;out[13]=y;out[14]=z;out[15]=1;return out;
}
function unit(v){const n=Math.hypot(...v)||1;return v.map(x=>x/n);}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function dot(a,b){return a.reduce((sum,v,i)=>sum+v*b[i],0);}
export function viewProjection(eye,target,aspect){
  const z=unit(eye.map((e,i)=>e-target[i])),x=unit(cross([0,1,0],z)),y=cross(z,x);
  const view=new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
  const f=1/Math.tan(Math.PI/6),near=.1,far=100;
  const projection=new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
  return multiply(projection,view);
}
