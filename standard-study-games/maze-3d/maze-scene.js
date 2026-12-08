import {createWorldView} from './world-view.js';

export function createMazeScene(canvas){
  const view=createWorldView(canvas);
  return function draw({world,position,cell,tileView,hazard}){
    if(!view.begin({x:position.x,y:position.y,cell,background:'#091b25'}))return;
    // The procedural terrain, visited cells and collision rules belong to main.js.
    for(let y=0;y<world.size;y++)for(let x=0;x<world.size;x++){
      if(!view.visible(x,y))continue;
      const [kind,label]=tileView(x,y,false);
      view.ground(x,y,1,1,kind==='start'?'#235d58':kind==='target'?'#734597':kind==='gate'?'#40366c':'#243f49','#152d37');
      if(kind==='stone'||kind==='wall'){
        view.box(x,y,0,.98,.98,.59,['#a9bac3','#536d7d','#728995']);
      }else if(kind==='gate'||kind==='target'){
        const colors=kind==='target'?['#da9cf8','#8644af','#b777d2']:['#a79bdc','#54477e','#8174b5'];
        view.box(x-.34,y-.26,0,.2,.22,.77,colors);
        view.box(x+.34,y-.26,0,.2,.22,.77,colors);
        view.box(x,y-.26,.77,.88,.22,.18,colors);
        view.label(x,y+.13,.32,label,kind==='target'?'#f5d0fe':'#e8e3ff');
      }else if(kind==='start')view.label(x,y,0.08,'START','#a7f3d0');
    }
    view.shadow(position.x,position.y,.72,.68);
    view.box(position.x,position.y,0,.44,.44,.34,['#4adbc2','#137f7c','#268e86']);
    view.box(position.x,position.y,.34,.34,.34,.24,['#f6d3a3','#b98c60','#e3b37c']);
    view.label(position.x,position.y,.88,'YOU','#a7f3d0');
    if(hazard&&view.visible(hazard.x,hazard.y)){
      view.box(hazard.x,hazard.y,.28,.34,.34,.13,['#fce7ad','#b68136','#f6cf73']);
      view.shadow(hazard.x,hazard.y,.33,.33);
    }
    view.end();
  };
}
