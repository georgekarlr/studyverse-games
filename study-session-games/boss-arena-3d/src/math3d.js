export function multiply(a,b){
  const out=new Float32Array(16);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++){let sum=0;for(let k=0;k<4;k++)sum+=a[k*4+r]*b[c*4+k];out[c*4+r]=sum;}
  return out;
}
export function transform(x,y,z,sx=1,sy=1,sz=1,ry=0,rx=0,rz=0){
  const cy=Math.cos(ry),s=Math.sin(ry),cx=Math.cos(rx),t=Math.sin(rx),cz=Math.cos(rz),u=Math.sin(rz);
  const a=new Float32Array([cy,0,-s,0,0,1,0,0,s,0,cy,0,x,y,z,1]);
  const b=new Float32Array([1,0,0,0,0,cx,t,0,0,-t,cx,0,0,0,0,1]);
  const c=new Float32Array([cz,u,0,0,-u,cz,0,0,0,0,1,0,0,0,0,1]);
  const d=new Float32Array([sx,0,0,0,0,sy,0,0,0,0,sz,0,0,0,0,1]);
  return multiply(multiply(multiply(a,b),c),d);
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
// Interleaved position and normal, indexed triangle strips converted to triangles.
export function surface(rows,columns,sample){
  const vertices=[],indices=[];
  for(let y=0;y<=rows;y++)for(let x=0;x<=columns;x++)vertices.push(...sample(y/rows,x/columns));
  for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){const a=y*(columns+1)+x,b=a+columns+1;indices.push(a,b,a+1,a+1,b,b+1);}
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}
export function sphere(rows=16,columns=24){
  return surface(rows,columns,(v,u)=>{const a=v*Math.PI,b=u*Math.PI*2,x=Math.sin(a)*Math.cos(b),y=Math.cos(a),z=Math.sin(a)*Math.sin(b);return [x,y,z,x,y,z];});
}
export function pillar(top=.8,bottom=1,segments=24){
  return surface(1,segments,(v,u)=>{const a=u*Math.PI*2,r=bottom+(top-bottom)*v,x=Math.cos(a),z=Math.sin(a),n=unit([x,(bottom-top)/2,z]);return [x*r,2*v-1,z*r,...n];});
}
export function ring(tube=.09){
  return surface(12,48,(v,u)=>{const a=u*Math.PI*2,b=v*Math.PI*2,x=Math.cos(a),z=Math.sin(a),n=[x*Math.cos(b),Math.sin(b),z*Math.cos(b)];return [x*(1+tube*Math.cos(b)),tube*Math.sin(b),z*(1+tube*Math.cos(b)),...n];});
}
export function disc(){
  return surface(1,64,(v,u)=>[v*Math.cos(u*Math.PI*2),0,v*Math.sin(u*Math.PI*2),0,1,0]);
}
