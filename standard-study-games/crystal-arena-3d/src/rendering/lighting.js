// Orthographic directional-light matrix for the bounded temple; column-major.
import {multiply} from './math3d.js';
export function lightMatrix(radius){
 const L=[-.48,.84,.34],n=Math.hypot(...L),z=L.map(v=>v/n),x=[z[2],0,-z[0]],nx=Math.hypot(...x);for(let i=0;i<3;i++)x[i]/=nx;
 const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]],d=radius*2.6,extent=radius+4,near=.1,far=d*2;
 const view=new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,0,0,-d,1]);
 const ortho=new Float32Array([1/extent,0,0,0,0,1/extent,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1]);return multiply(ortho,view);
}
export const SHADOW_SIZE=1024;
