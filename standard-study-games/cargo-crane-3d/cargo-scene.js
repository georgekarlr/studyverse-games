import {createWorldView} from './world-view.js';

export function createCargoScene(canvas){
  const view=createWorldView(canvas);
  const containerColors=[['#e3a35e','#9b603b','#c88349'],['#83b8e5','#3e6f9b','#649bc6'],['#a4cdb0','#497862','#76aa86']];
  return function draw({yard,run,target,pairs,cell}){
    if(!view.begin({x:run.crane.x,y:run.crane.y,cell,background:'#142831'}))return;
    for(let y=0;y<yard.height;y++)for(let x=0;x<yard.width;x++){
      if(!view.visible(x,y))continue;
      view.ground(x,y,1,1,y===yard.lane?'#59616a':(x+y)%2?'#455760':'#4a5e66','#35474e');
      if(y===yard.lane&&x%2===0)view.ground(x,y,.55,.06,'#e9ca77');
    }
    for(const b of yard.bays){
      if(!view.visible(b.x,b.y))continue;
      const color=b.id===target?'#f9cf63':pairs.some(p=>p.right===b.id)?'#7cddbe':'#bdd8e5';
      view.ground(b.x,b.y,.95,.95,color);
      view.ground(b.x,b.y,.83,.83,'#213d48');
      view.label(b.x,b.y-.38,.05,'B'+b.number,color);
    }
    for(const b of yard.blocks)if(view.visible(b.x,b.y))view.box(b.x,b.y,0,.93,.93,.64,['#9aaab0','#56696f','#798c96']);
    for(const [i,c] of yard.cargo.entries()){
      const p=run.positions.get(c.id);
      if(!p||!view.visible(p.x,p.y))continue;
      const z=run.holding === c.id ? .66 : 0;
      view.shadow(p.x,p.y,.74,.74);
      view.box(p.x,p.y,z,.69,.69,.43,containerColors[i%containerColors.length]);
      view.label(p.x,p.y,z+.47,'C'+c.number);
    }
    if(view.visible(run.forkX,yard.lane)){
      view.shadow(run.forkX,yard.lane,.95,.74);
      view.box(run.forkX,yard.lane,0,.9,.64,.19,['#59616a','#232e38','#414a51']);
      view.box(run.forkX,yard.lane,.19,.63,.51,.31,['#ffd083','#bd812b','#e5a843']);
      view.box(run.forkX,yard.lane,.5,.39,.42,.35,['#a0d8ed','#496879','#7aa4b9']);
      view.label(run.forkX,yard.lane,.97,'F','#ffdb9b');
    }
    const {x,y}=run.crane,steel=['#f4c75a','#a47525','#d6a23d'];
    // Four legs and overhead lifting beam, not a change to the yard collision model.
    for(const dx of [-.47,.47])for(const dy of [-.43,.43]){
      view.box(x+dx,y+dy,0,.12,.13,1.22,steel);
    }
    view.box(x,y-.43,1.22,1.1,.15,.15,steel);
    view.box(x,y+.43,1.22,1.1,.15,.15,steel);
    view.box(x,y,1.22,.19,.94,.14,steel);
    view.label(x,y,1.63,'CRANE','#ffe19b');
    view.end();
  };
}
