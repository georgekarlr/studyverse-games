// Reuses the required authored rigid library for the first-pass spectral model.
export function renderWraith(view,reduced,add){
 const w=view.wraith;if(!w)return;
 for(const e of w.effects){const t=1-e.left/.35,r=reduced?.65:.4+t*1.1;add('ring','violet',e.x,.06,e.z,r,.8,r,0,.65*(1-t),.15,3);}
 if(!w.active)return;
 const y=reduced?0:Math.sin(view.elapsed*5)*.09,a=w.heading;
 const part=(shape,color,dx,dy,dz,sx,sy,sz,glow=.3,pitch=0)=>add(shape,color,w.x+dx*Math.cos(a)+dz*Math.sin(a),dy+y,w.z-dx*Math.sin(a)+dz*Math.cos(a),sx,sy,sz,a,glow,.28,3,pitch);
 add('ring','violet',w.x,.04,w.z,.64,.6,.64,0,.7,.15,3);
 part('guardianPlate','indigo',0,.94,0,.37,.57,.25,.18);
 part('chest','violet',0,1.25,0,.34,.34,.22,.4);
 part('guardianCrown','indigo',0,1.82,0,.26,.30,.25,.4);
 part('facet','violet',0,1.75,.24,.17,.06,.07,1.1);
 for(const side of [-1,1]){part('shoulder','violet',side*.43,1.33,0,.22,.19,.21,.48);part('greave','indigo',side*.43,.96,.08,.11,.25,.12,.3);part('facet','violet',side*.18,.49,-.06,.13,.32,.13,.5);}
 if(w.phase==='warning')add('ring','amber',w.x,.075,w.z,1.65,1.1,1.65,0,.95,.2,3);
 if(w.phase==='relocate'&&!reduced){for(let i=1;i<=3;i++){const s=.22-i*.035;add('facet','violet',w.x-Math.sin(a)*i*.35,1.15,w.z-Math.cos(a)*i*.35,s,s*2,s,a,.65,.15,3);}}
}
