// Same game-facing API on GPU and software. All labels stay on the accessible UI/Canvas2D overlay.
import {createGpuView,orthographicMatrix} from './gpu-view.js';
import {createSoftwareWorldView,projectPoint} from './software-world-view.js';
export {projectPoint};
export function createWorldView(canvas,visibility){
 const software=createSoftwareWorldView(canvas),gpu=createGpuView(canvas,visibility),ctx=canvas.getContext('2d');
 let width=0,height=0,scale=48,cx=0,cy=0,active=false,frame=null;
 const calls=[],labels=[];let layer=0;
 function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight;if(!width||!height)return false;
  const ratio=Math.min(window.devicePixelRatio||1,1.8,Math.sqrt(2000000/(width*height))),w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  ctx.setTransform(w/width,0,0,h/height,0,0);return true;
 }
 function begin(options){
  if(!resize())return false;frame=options;cx=options.x;cy=options.y;scale=Math.max(1,options.cell);layer=0;calls.length=0;labels.length=0;
  active=gpu.begin(orthographicMatrix(cx,cy,width,height,scale),options.background||'#0b1b26');
  if(!active)return software.begin(options);
  ctx.clearRect(0,0,width,height);return true;
 }
 function replay(name,args){if(!active){software[name](...args);return true;}calls.push([name,args]);return false;}
 function ground(...args){if(replay('ground',args))return;const [x,y,w,d,color,stroke]=args,z=.00001*(++layer);
  const rect=(ww,dd,zz,c)=>gpu.polygon([[x-ww/2,y-dd/2,zz],[x+ww/2,y-dd/2,zz],[x+ww/2,y+dd/2,zz],[x-ww/2,y+dd/2,zz]],c);
  if(stroke){rect(w,d,z,stroke);rect(Math.max(.001,w-.018),Math.max(.001,d-.018),z+.000002,color);}else rect(w,d,z,color);
 }
 function box(...args){if(replay('box',args))return;gpu.box(...args);}
 function model(x,y,z,w,d,h,palette,name='study-detail',material=0,angle=0){if(replay('box',[x,y,z,w,d,h,palette]))return;gpu.box(x,y,z,w,d,h,palette,angle,name,material);}
 function shadow(...args){if(replay('shadow',args))return;const [x,y,w,d]=args,points=[];for(let i=0;i<16;i++){const a=i*Math.PI/8;points.push([x+Math.cos(a)*w*.5,y+Math.sin(a)*d*.5,.012]);}gpu.polygon(points,'rgba(0,0,0,.32)');}
 function label(...args){if(replay('label',args))return;if(args[3])labels.push(args);}
 function end(){
  if(!active){software.end();return;}
  if(!gpu.end()){active=false;if(software.begin(frame)){for(const [name,args] of calls)software[name](...args);software.end();}calls.length=0;labels.length=0;return;}
  labels.sort((a,b)=>(a[1]+a[2]*.18)-(b[1]+b[2]*.18));
  for(const [x,y,z,text,accent='#eaf9ff'] of labels){
   const [sx,sy]=projectPoint(x,y,z,cx,cy,width,height,scale);if(sx<0||sx>width||sy<0||sy>height)continue;
   const size=Math.max(11,Math.min(20,scale*.27));ctx.font='bold '+size+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   const w=ctx.measureText(text).width+12,h=size+7;ctx.fillStyle='#0b1b2de8';ctx.fillRect(sx-w/2,sy-h/2,w,h);ctx.fillStyle=accent;ctx.fillText(text,sx,sy);
  }
  calls.length=0;labels.length=0;
 }
 function visible(x,y,margin=2){return Math.abs(x-cx)<=width/(2*scale)+margin&&Math.abs(y-cy)<=height/(1.52*scale)+margin;}
 return {begin,end,ground,box,model,shadow,label,visible,range(w,h,margin=2){return {x0:Math.max(0,Math.floor(cx-width/(2*scale)-margin)),x1:Math.min(w,Math.ceil(cx+width/(2*scale)+margin+1)),y0:Math.max(0,Math.floor(cy-height/(1.52*scale)-margin)),y1:Math.min(h,Math.ceil(cy+height/(1.52*scale)+margin+1))};},motion:t=>gpu.motion(t),dispose:()=>gpu.dispose()};
}
