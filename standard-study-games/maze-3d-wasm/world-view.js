// Same game-facing API on GPU and software. All labels stay on the accessible UI/Canvas2D overlay.
import {createGpuView,orthographicMatrix} from './gpu-view.js';
import {createSoftwareWorldView,projectPoint} from './software-world-view.js';
export {projectPoint};
export function createWorldView(canvas,assets){
 const software=createSoftwareWorldView(canvas),gpu=createGpuView(canvas,assets),ctx=canvas.getContext('2d');
 let width=0,height=0,scale=48,cx=0,cy=0,active=false;
 const labels=[];const groundOptions={unlit:true},shadowOptions={opacity:.4};
 const shadowColor=['#000000'],swatches=new Map();
 function paint(color){
  let palette=swatches.get(color);
  if(!palette){palette=[color];swatches.set(color,palette);}
  return palette;
 }
 function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight;if(!width||!height)return false;
  const ratio=Math.min(window.devicePixelRatio||1,1.8,Math.sqrt(2000000/(width*height))),w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  ctx.setTransform(w/width,0,0,h/height,0,0);return true;
 }
 function begin(options,softwareOnly=false){
  if(!resize())return false;cx=options.x;cy=options.y;scale=Math.max(1,options.cell);labels.length=0;
  active=!softwareOnly&&gpu.begin(orthographicMatrix(cx,cy,width,height,scale),options.background||'#0b1b26',[cx,cy+14,16]);
  if(!active)return software.begin(options);
  ctx.clearRect(0,0,width,height);return true;
 }
 function ground(x,y,w,d,color,stroke){
  if(!active)return software.ground(x,y,w,d,color,stroke);
  if(stroke)gpu.model(x,y,0,w,d,.001,paint(stroke),0,'slab',3,groundOptions);
  gpu.model(x,y,.0005,stroke?w-.018:w,stroke?d-.018:d,.001,paint(color),0,'slab',3,groundOptions);
 }
 function model(x,y,z,w,d,h,palette,name,material=0,angle=0){
  if(!active)return software.box(x,y,z,w,d,h,palette);
  gpu.model(x,y,z,w,d,h,palette,angle,name,material);
 }
 function shadow(x,y,w,d){
  if(!active)return software.shadow(x,y,w,d);
  gpu.model(x,y,.012,w,d,.001,shadowColor,0,'slab',3,shadowOptions);
 }
 function label(...args){if(!active)return software.label(...args);if(args[3])labels.push(args);}
 function end(){
  if(!active){software.end();return true;}
  if(!gpu.end()){active=false;labels.length=0;return false;}
  labels.sort((a,b)=>(a[1]+a[2]*.18)-(b[1]+b[2]*.18));
  for(const [x,y,z,text,accent='#eaf9ff'] of labels){
   const [sx,sy]=projectPoint(x,y,z,cx,cy,width,height,scale);if(sx<0||sx>width||sy<0||sy>height)continue;
   const size=Math.max(11,Math.min(20,scale*.27));ctx.font='bold '+size+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   const w=ctx.measureText(text).width+12,h=size+7;ctx.fillStyle='#0b1b2de8';ctx.fillRect(sx-w/2,sy-h/2,w,h);ctx.fillStyle=accent;ctx.fillText(text,sx,sy);
  }
  labels.length=0;return true;
 }
 function visible(x,y,margin=2){return Math.abs(x-cx)<=width/(2*scale)+margin&&Math.abs(y-cy)<=height/(1.52*scale)+margin;}
 return {begin,end,ground,model,shadow,label,visible,range(w,h,margin=2){return {x0:Math.max(0,Math.floor(cx-width/(2*scale)-margin)),x1:Math.min(w,Math.ceil(cx+width/(2*scale)+margin+1)),y0:Math.max(0,Math.floor(cy-height/(1.52*scale)-margin)),y1:Math.min(h,Math.ceil(cy+height/(1.52*scale)+margin+1))};},motion:t=>gpu.motion(t),dispose:()=>gpu.dispose()};
}
