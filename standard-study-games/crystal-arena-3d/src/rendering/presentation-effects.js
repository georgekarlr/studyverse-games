// Bounded deterministic instance effects. No extra simulation entities or timers.
const TAU=Math.PI*2;
function motes(add,color,x,z,y,radius,t,count,glow){
 for(let i=0;i<count;i++){const a=i*TAU/count+t*.9,r=radius*(.78+.22*Math.sin(i*2.7+t));const h=y+.14*Math.sin(t*2+i);add('facet',color,x+Math.cos(a)*r,h,z+Math.sin(a)*r,.035,.085,.035,a,glow,.15,3);}
}
export function renderAmbient(view,reduced,add){
 if(reduced)return;const t=view.elapsed,r=view.layout.radius;
 for(let i=0;i<8;i++){const a=i*TAU/8+t*.025;add('facet','ice',Math.cos(a)*(r-.7),.6+.3*Math.sin(t*.7+i),Math.sin(a)*(r-.7),.035,.085,.035,a,.38,.15,3);}
 motes(add,'ice',0,0,1.15,.95,t,6,.55);
}
export function renderMobility(view,reduced,add){
 const p=view.player;
 for(const e of p.effects){
  const t=1-e.remaining/e.life,r=.42+t*(e.kind==='blink'?1.05:.6),color=e.kind==='blink'?'violet':'ice';
  add('ring',color,e.x,.055,e.z,r,.52,r,0,.75*(1-t),.3,3);
  if(!reduced)motes(add,color,e.x,e.z,.4+t*.4,r,t*4,6,.9*(1-t));
 }
 if(p.skill==='dash'&&!reduced){const a=p.heading;for(let i=1;i<=5;i++){const d=i*.22,s=.095*(1-i/7);add('facet','ice',p.x-Math.sin(a)*d,.65,p.z-Math.cos(a)*d,s,.22,s,a,.9-i*.10,.18,3);}}
}
export function renderTransfer(view,visuals,reduced,add){
 if(reduced)return;
 for(const c of visuals){if(!c.transition)continue;const t=c.transition;const r=.18+.22*Math.sin(Math.PI*t);motes(add,c.owner==='thief'?'violet':'ice',c.x,c.z,c.y,r,t*5,4,.65);}
}
