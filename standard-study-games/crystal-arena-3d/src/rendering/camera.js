import {viewProjection} from './math3d.js';
export function arenaCamera(layout,width,height){
 const aspect=Math.max(.25,width/Math.max(1,height)),radius=layout.radius;
 // Perspective frame preserves screen-relative X/Z movement and fits the arena in narrow views.
 const distance=radius*Math.max(2.35,2.20/aspect);
 const eye=[0,distance*.88,distance*.62],target=[0,0,0];
 return {eye,vp:viewProjection(eye,target,aspect)};
}
export function projectLabel(vp,x,y,z,width,height){
 const a=vp[0]*x+vp[4]*y+vp[8]*z+vp[12],b=vp[1]*x+vp[5]*y+vp[9]*z+vp[13],w=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
 if(w<=0)return null;const nx=a/w,ny=b/w;if(Math.abs(nx)>1.05||Math.abs(ny)>1.05)return null;return {x:(nx+1)*width*.5,y:(1-ny)*height*.5};
}
