// Original authored spectral cowl, mantle and sleeves.
export function renderWraith(view,reduced,add){
 const w=view.wraith;if(!w)return;
 for(const e of w.effects){const t=1-e.left/.35,r=reduced?.65:.4+t*1.1;add('ring','violet',e.x,.06,e.z,r,.8,r,0,.65*(1-t),.15,3);}
 if(!w.active)return;
 const y=reduced?0:Math.sin(view.elapsed*4.2)*.11,a=w.heading,fade=reduced?1:Math.max(.08,Math.min(1,w.phase==='appear'?w.age/.30:w.remaining/.24)),sway=reduced?0:Math.sin(view.elapsed*4)*.12;
 const part=(shape,color,dx,dy,dz,sx,sy,sz,glow=.3,pitch=0)=>add(shape,color,w.x+dx*Math.cos(a)+dz*Math.sin(a),dy*fade+y,w.z-dx*Math.sin(a)+dz*Math.cos(a),sx*fade,sy*fade,sz*fade,a,glow,.28,3,pitch);
 add('ring','violet',w.x,.04,w.z,.64,.6,.64,0,.7,.15,3);
 part('wraithMantle','indigo',0,.94,0,.44,.69,.30,.18,sway+((w.phase==='relocate'||w.phase==='wave-drift')&&!reduced?.27:0));
 part('chest','violet',0,1.25,0,.34,.34,.22,.4);
 part('wraithCowl','indigo',0,1.82,0,.26,.30,.25,.4);
 part('facet','violet',0,1.75,.24,.17,.06,.07,1.1);
 for(const side of [-1,1]){part('shoulder','violet',side*.43,1.33,0,.22,.19,.21,.48);part('wraithSleeve','indigo',side*.43,.96,.08,.15,.29,.16,.3,w.phase==='warning'&&!reduced?-.6:side*sway);part('facet','violet',side*.18,.49,-.06,.13,.32,.13,.5);}
 if(w.phase==='warning')add('ring','amber',w.x,.075,w.z,1.65,1.1,1.65,0,.95,.2,3);
 if((w.phase==='relocate'||w.phase==='wave-drift')&&!reduced){for(let i=1;i<=3;i++){const s=.22-i*.035;add('facet','violet',w.x-Math.sin(a)*i*.35,1.15,w.z-Math.cos(a)*i*.35,s,s*2,s,a,.65,.15,3);}}
}
