import {createWorldView} from './world-view.js';
import {blend,reducedMotion,ease} from './visual-motion.js';

export function createCargoScene(canvas){
  const view=createWorldView(canvas);
  const containerColors=[['#e3a35e','#9b603b','#c88349'],['#83b8e5','#3e6f9b','#649bc6'],['#a4cdb0','#497862','#76aa86']];
  let camera=null;const lifts=new Map();
  function draw({yard,run,target,pairs,cell,dt=0}){
    const reduced=reducedMotion(),a=1-Math.exp(-14*dt);camera=!camera||reduced?{...run.crane}:{x:blend(camera.x,run.crane.x,a),y:blend(camera.y,run.crane.y,a)};
    if(!view.begin({x:camera.x,y:camera.y,cell,background:'#142831'}))return;
    let hookHeight=.54;
    const range=view.range(yard.width,yard.height);for(let y=range.y0;y<range.y1;y++)for(let x=range.x0;x<range.x1;x++){
      if(!view.visible(x,y))continue;
      view.ground(x,y,1,1,y===yard.lane?'#59616a':(x+y)%2?'#455760':'#4a5e66','#35474e');
      if(y===yard.lane&&x%2===0)view.ground(x,y,.55,.06,'#e9ca77');
    }
    for(const b of yard.bays){
      if(!view.visible(b.x,b.y))continue;
      const color=b.id===target?'#f9cf63':pairs.some(p=>p.right===b.id)?'#7cddbe':'#bdd8e5';
      view.ground(b.x,b.y,.95,.95,color);
      view.ground(b.x,b.y,.83,.83,'#213d48');
      view.label(b.x,b.y-.38,.05,'B'+b.number,color);for(const side of [-1,1])view.model(b.x+side*.37,b.y-.37,.015,.10,.10,.045,['#f0ce75','#8d712f','#b59a4b'],'bay-marker',0);
    }
    for(const b of yard.blocks)if(view.visible(b.x,b.y))view.model(b.x,b.y,0,.93,.93,.64,['#9aaab0','#56696f','#798c96'],'barrier',3);
    for(const [i,c] of yard.cargo.entries()){
      const p=run.positions.get(c.id);
      if(!p||!view.visible(p.x,p.y))continue;
      const goal=run.holding===c.id?.66:0;let lift=lifts.get(c.id);if(!lift){lift={z:goal,from:goal,to:goal,t:1};lifts.set(c.id,lift);}if(lift.to!==goal){lift.from=lift.z;lift.to=goal;lift.t=0;}lift.t=reduced?1:Math.min(1,lift.t+dt/.32);lift.z=blend(lift.from,lift.to,view.motion(lift.t));const z=lift.z;if(run.holding===c.id)hookHeight=z+.43;
      view.shadow(p.x,p.y,.74,.74);
      const colors=containerColors[i%containerColors.length];view.model(p.x,p.y,z,.69,.69,.43,colors,'study-detail',1);
      view.model(p.x,p.y,z+.43,.63,.63,.025,colors,'container-roof',1);
      for(const side of [-1,1])view.model(p.x+side*.22,p.y+.35,z+.04,.045,.026,.35,['#b7c0bd','#52626a','#819095'],'lock-bar',2);
      view.label(p.x,p.y,z+.47,'C'+c.number);
    }
    if(view.visible(run.forkX,yard.lane)){
      view.shadow(run.forkX,yard.lane,.95,.74);
      view.model(run.forkX,yard.lane,0,.9,.64,.19,['#59616a','#232e38','#414a51'],'fork-chassis',2);
      view.model(run.forkX,yard.lane,.19,.63,.51,.31,['#ffd083','#bd812b','#e5a843'],'fork-body',0);
      view.model(run.forkX,yard.lane,.5,.39,.42,.35,['#a0d8ed','#496879','#7aa4b9'],'fork-cab',2);
      view.label(run.forkX,yard.lane,.97,'F','#ffdb9b');
    }
    const {x,y}=run.crane,steel=['#f4c75a','#a47525','#d6a23d'];
    // Four legs and overhead lifting beam, not a change to the yard collision model.
    for(const dx of [-.47,.47])for(const dy of [-.43,.43]){
      view.model(x+dx,y+dy,0,.12,.13,1.22,steel,'crane-leg',0);view.model(x+dx,y+dy,0,.22,.24,.12,['#66727a','#243038','#41515b'],'wheel-base',2);
    }
    view.model(x,y-.43,1.22,1.1,.15,.15,steel,'gantry-beam',0);
    view.model(x,y+.43,1.22,1.1,.15,.15,steel,'gantry-beam',0);
    view.model(x,y,1.22,.19,.94,.14,steel,'gantry-beam',0);
    const cableColors=['#a9b6b8','#52626a','#79868e'];const top=1.22,lower=Math.min(1.16,hookHeight);for(const dx of [-.16,.16])view.box(x+dx,y,lower,.025,.025,top-lower,cableColors);
    view.model(x,y,lower,.48,.42,.07,steel,'spreader',0);view.label(x,y,1.63,'CRANE','#ffe19b');
    view.end();
  }
  draw.resetMotion=()=>{camera=null;lifts.clear();};draw.dispose=()=>{lifts.clear();view.dispose();};return draw;
}
