export function multiply(a,b){
  const out=new Float32Array(16);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++){let sum=0;for(let k=0;k<4;k++)sum+=a[k*4+r]*b[c*4+k];out[c*4+r]=sum;}
  return out;
}
export function transform(x,y,z,sx=1,sy=1,sz=1,ry=0,rx=0,rz=0){
  const cy=Math.cos(ry),s=Math.sin(ry),cx=Math.cos(rx),t=Math.sin(rx),cz=Math.cos(rz),u=Math.sin(rz);
  // T * Ry * Rx * Rz * S, expanded to avoid four matrices and three products.
  return new Float32Array([
    (cy*cz+s*t*u)*sx,cx*u*sx,(-s*cz+cy*t*u)*sx,0,
    (-cy*u+s*t*cz)*sy,cx*cz*sy,(s*u+cy*t*cz)*sy,0,
    s*cx*sz,-t*sz,cy*cx*sz,0,x,y,z,1
  ]);
}
function unit(v){const n=Math.hypot(...v)||1;return v.map(x=>x/n);}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function dot(a,b){return a.reduce((sum,v,i)=>sum+v*b[i],0);}
export function viewProjection(eye,target,aspect){
  const z=unit(eye.map((e,i)=>e-target[i])),x=unit(cross([0,1,0],z)),y=cross(z,x);
  const view=new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
  const f=1/Math.tan(Math.PI/6),near=.1,far=512;
  const projection=new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
  return multiply(projection,view);
}
