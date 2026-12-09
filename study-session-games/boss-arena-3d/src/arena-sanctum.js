// C04: original low-poly celestial scenery outside the playable disc.
// Static scenery is built once. Optional animations follow simulation time.
import {surface,transform} from './math3d.js';
export function createSanctumMeshes(){
 const arch=surface(8,24,(v,u)=>{
  const a=u*Math.PI,b=v*Math.PI*2,c=Math.cos(a),s=Math.sin(a),r=1+.095*Math.cos(b);
  return [c*r,s*r,.10*Math.sin(b),c*Math.cos(b),s*Math.cos(b),Math.sin(b)];
 });
 return {sanctumArch:arch};
}
export function buildSanctum(prop){
 // Wide open central disc; archways, islands and foliage are outside it.
 for(let i=0;i<6;i++){
  const a=i*Math.PI/3+.26,x=Math.sin(a)*16.2,z=Math.cos(a)*16.2,ry=a+Math.PI/2;
  prop('sanctumArch','marble',x,2.6,z,2.55,3.05,1.6,ry,0,0,0,.25,0,1);
  prop('sanctumArch','gold',x,2.65,z,2.61,3.10,.65,ry,0,0,.07,.65,0,2);
  for(const side of [-1,1]){
   const xx=x+side*Math.cos(ry)*2.52,zz=z-side*Math.sin(ry)*2.52;
   prop('column','slate',xx,.9,zz,.36,1.7,.36,ry,0,0,0,.25,0,1);
   prop('plinth','gold',xx,2.65,zz,.47,.13,.47,ry,0,0,.08,.65,0,2);
  }
 }
 for(let i=0;i<8;i++){
  const a=i*2*Math.PI/8+.38,r=22+(i%3)*5,x=Math.sin(a)*r,z=Math.cos(a)*r,y=-2-(i%2)*2,s=2.6+(i%3)*.6;
  prop('facet','slate',x,y-1.6,z,s,3.7,s*.8,a,0,0,0,.1,0,1);
  prop('plinth','stone',x,y+.65,z,s,.30,s*.83,a,0,0,0,.2,0,1);
  prop('facet','mountain',x,y+1.8,z,s*.48,1.9,s*.39,a,0,0,0,.15,0,1);
  prop('crystal',i%2?'ice':'violet',x+.9,y+2.1,z-.8,.27,1.0,.27,a,0,0,.27,.35,0,2);
  if(i%2===0){prop('plinth','marble',x,y+.98,z,s*.68,.09,s*.62,a,0,0,.02,.5,0,2);prop('column','slate',x-.8,y+1.1,z+.5,.16,.65,.16,a,0,0,0,.1,0,2);prop('facet','foliage',x-.8,y+2.05,z+.5,.7,.8,.65,a,0,0,0,.1,0,2);}
 }
 for(let i=0;i<7;i++){const a=i*2*Math.PI/7+.12,r=37,x=Math.sin(a)*r,z=Math.cos(a)*r;prop('facet','mountain',x,-4,z,5.6,6+(i%3)*2,4.5,a,0,0,0,.1,0,1);}
}
export function renderSanctumAtmosphere({draw,t,detail,reducedMotion,phase=1}){
 if(detail<1)return;
 // Narrow falling light-water columns on distant islands.
 for(let i=0;i<4;i++){
  const index=i*2,a=index*2*Math.PI/8+.38,r=22+(index%3)*5,x=Math.sin(a)*r+1.1*Math.sin(a),z=Math.cos(a)*r+1.1*Math.cos(a);
  draw('column',transform(x,-4.4,z,.17,3.6,.17),phase===3?'ivory':'water',.20,.15);
  if(detail>1)draw('column',transform(x+.12,-4.3,z+.06,.055,3.5,.055),'ice',.36,.18);
  if(detail>1&&!reducedMotion){const y=-1.4-((t*.75+i*.8)%5.7);draw('facet',transform(x,y,z,.11,.32,.11),'ice',.38,.1);}
 }
 // Mist banks and a distant celestial moon are decorative and bounded.
 if(detail>1)for(let i=0;i<5;i++){
  const a=i*2*Math.PI/5+(reducedMotion?0:t*.007),r=31;
  draw('ball',transform(Math.cos(a)*r,-3.3+(i%2)*1.2,Math.sin(a)*r,3.8,.35,1.4,a),'mist',.02,.05);
 }
 draw('ball',transform(-27,13,-39,2.5,2.5,2.5),'ivory',.65,.05);
}
