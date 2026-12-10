// The same instanced WebGL2 mesh path as the rest of the celestial environment.
export function renderHazards(view,reduced,add){
 const h=view.hazards;if(!h)return;
 const wave=h.wave;
 if(wave){
  if(wave.warning){
   const pulse=reduced?1:.66+.34*Math.sin(view.elapsed*8);
   add('ring','violet',0,1.17,0,.60,.55,.60,0,pulse,.2,3);
   add('ring','violet',0,.055,0,1.15,.50,1.15,0,pulse,.15,3);
   add('ring','violet',0,.035,0,view.layout.waveRadius,.38,view.layout.waveRadius,0,.55,.15,3);
  }else{
   const r=Math.max(.08,wave.radius);
   // Visual ring and its inner rim track the authoritative sweep.
   add('ring','violet',0,.065,0,r,1.8,r,0,1.15,.15,3);
   if(!reduced){for(let i=0;i<12;i++){const a=i*Math.PI/6+view.elapsed*.23;add('facet','violet',Math.cos(a)*r,.13,Math.sin(a)*r,.055,.16,.055,a,.85,.1,3);}}
   const inner=Math.max(.06,r-.32);
   add('ring','ice',0,.04,0,inner,.7,inner,0,.65,.1,3);
  }
 }
 const g=h.tower;
 if(h.orbWarning){add('ring','amber',g.x,.065,g.z,1.2,.65,1.2,0,.95,.2,3);add('ring','amber',g.x,2.14,g.z,.52,.65,.52,0,1.05,.15,3);}
 for(const o of h.orbs){
  add('answerGem','amber',o.x,.65,o.z,.32,.31,.32,reduced?0:view.elapsed*2.5,1.35,.1,3);
  if(!reduced)add('ring','amber',o.x,.65,o.z,.34,.75,.34,view.elapsed, .75,.1,3,Math.PI/2);
  add('disc','dark',o.x,.015,o.z,.40,1,.40);
  if(!reduced)for(let i=1;i<=3;i++){const s=.22-i*.035;add('crystal','amber',o.x-o.dx*i*.25,.65,o.z-o.dz*i*.25,s,s,s,0,.9-i*.15,.1,3);}
 }
 for(const e of h.effects){
  const t=1-e.left/e.life,r=reduced?.65:.35+t*.75;
  add('ring','amber',e.x,.075,e.z,r,.6,r,0,.7*(1-t),.1,3);
 }
 if(view.recovery>0||view.player.protected)add('ring','ice',view.player.x,.045,view.player.z,.58,.65,.58,0,.85,.2,3);
}
