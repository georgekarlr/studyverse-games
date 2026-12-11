// Original interior prop placement. Presentation only; no exterior scenery.
import {transform} from './math3d.js';
import {decorateTemplePillar} from './arena-celestial-visuals.js';
export function createArenaEnvironment(){
  const scenery=[];let obstruction=null;
  function prop(shape,color,x,y,z,sx,sy,sz,ry=0,rx=0,rz=0,glow=0,metal=.2,ground=0,detail=0){scenery.push({shape,color,m:transform(x,y,z,sx,sy,sz,ry,rx,rz),glow,metal,ground,obstruction,detail});}
  prop('plinth','slate',0,-.73,0,14.4,.70,14.4,0,0,0,0,.18);
  prop('floor','stone',0,0,0,13,1,13,0,0,0,0,.1,1);
  prop('ring','marble',0,.018,0,12.75,.12,12.75,0,0,0,0,.16,0,0);
  prop('ring','slate',0,.023,0,11.75,.13,11.75,0,0,0,0,.15,0,1);
  for(const radius of [3.8,7,10.9,12.4])prop('ring','gold',0,.04,0,radius,.15,radius,0,0,0,.12);
  // Inlaid compass motifs and perimeter bases, all within the existing scene.
  for(let i=0;i<12;i++){const a=i*Math.PI/6,x=Math.cos(a)*8.6,z=Math.sin(a)*8.6;prop('facet','gold',x,.055,z,.16,.035,.46,-a,0,0,.06,.6,0,1);}
  for(let i=0;i<16;i++){
    const a=(i+.5)*Math.PI/8,x=12.15*Math.cos(a),z=12.15*Math.sin(a),h=i%2?2.1:3.1;
    obstruction={x,z};
    prop('templeShaft','marble',x,h/2,z,.58,h/2,.58,a);prop('ring','gold',x,.35,z,.72,.15,.72);prop('ring','gold',x,h,z,.69,.12,.69);
    prop('crystal','cyan',x,h+.5,z,.23,.55,.23,a,0,0,.75,.6);
    prop('plinth','stone',x,.13,z,.88,.13,.88,a,0,0,0,.25,0,1);
    prop('ring','silver',x,h*.52,z,.59,.18,.59,0,0,0,.03,.7,0,2);
    decorateTemplePillar(prop,{x,z,h,a,index:i});
    const ix=x-Math.cos(a)*.61,iz=z-Math.sin(a)*.61;
    prop('templeFiligree','gold',ix,h*.63,iz,.29,.36,.16,-a-Math.PI/2,0,0,.04,.65,0,2);
    prop('crystalMount','silver',x,h+.34,z,.34,.34,.20,a,Math.PI/2,0,.05,.6,0,2);
    obstruction=null;prop('floor','dark',x,.016,z,.9,1,.9);
    const edge=13.15,ex=edge*Math.cos(a),ez=edge*Math.sin(a);prop('plinth','slate',ex,.19,ez,.84,.19,.58,-a,0,0,0,.18,0,0);
    if(i%2===0)prop('plinth','marble',ex,.48,ez,.40,.20,.40,-a,0,0,0,.18,0,1);
  }
  return scenery;
}
