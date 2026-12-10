import {createWorldView} from './world-view.js';
import {blend,ease,reducedMotion} from './visual-motion.js';

export function createMazeScene(canvas){
  const view=createWorldView(canvas);
  let pose=null,clock=0;
  function draw({world,position,cell,tileView,hazard,dt=0,instant=false}){
    const reduced=instant||reducedMotion();clock+=reduced?0:dt;
    if(!pose||reduced)pose={x:position.x,y:position.y,fromX:position.x,fromY:position.y,toX:position.x,toY:position.y,t:1,dx:0,dy:-1};
    if(pose.toX!==position.x||pose.toY!==position.y){const dx=position.x-pose.toX,dy=position.y-pose.toY;pose={x:pose.toX,y:pose.toY,fromX:pose.toX,fromY:pose.toY,toX:position.x,toY:position.y,t:Math.abs(dx)+Math.abs(dy)===1?0:1,dx,dy};}
    pose.t=Math.min(1,pose.t+dt/.12);const k=view.motion(pose.t);pose.x=blend(pose.fromX,pose.toX,k);pose.y=blend(pose.fromY,pose.toY,k);
    if(!view.begin({x:pose.x,y:pose.y,cell,background:'#091b25'}))return;
    // The procedural terrain, visited cells and collision rules belong to main.js.
    for(let y=0;y<world.size;y++)for(let x=0;x<world.size;x++){
      if(!view.visible(x,y))continue;
      const [kind,label]=tileView(x,y,false);
      view.ground(x,y,1,1,kind==='start'?'#235d58':kind==='target'?'#734597':kind==='gate'?'#40366c':'#243f49','#152d37');
      if(kind==='stone'||kind==='wall'){
        view.model(x,y,0,.98,.98,.48,['#a9bac3','#536d7d','#728995']);view.box(x,y,.48,.99,.99,.11,['#b6c5c7','#627b87','#849ba4']);
      }else if(kind==='gate'||kind==='target'){
        const colors=kind==='target'?['#da9cf8','#8644af','#b777d2']:['#a79bdc','#54477e','#8174b5'];
        view.box(x-.34,y-.26,0,.2,.22,.77,colors);
        view.box(x+.34,y-.26,0,.2,.22,.77,colors);
        view.box(x,y-.26,.77,.88,.22,.18,colors);
        const pulse=reduced?0:(Math.sin(clock*2.5+x+y)+1)*.5;view.box(x,y-.28,.07,.42,.035,.66,['#a59cce','#65568d','#9586b6']);view.box(x,y-.22,.08,.14+pulse*.07,.035,.57,['#d9c2f2','#9279c0','#b8a3df']);
        view.label(x,y+.13,.32,label,kind==='target'?'#f5d0fe':'#e8e3ff');
      }else if(kind==='start')view.label(x,y,0.08,'START','#a7f3d0');
    }
    const {x:px,y:py}=pose,walk=!reduced&&pose.t<1,step=walk?Math.sin(pose.t*Math.PI*2)*.10:0,bob=walk?Math.sin(pose.t*Math.PI)*.035:0;
    const forwardX=pose.dx||0,forwardY=pose.dy||0,sideX=forwardY,sideY=-forwardX;
    view.shadow(px,py,.72,.68);
    const cloth=['#4adbc2','#137f7c','#268e86'],boots=['#728697','#344753','#4e6471'],skin=['#f6d3a3','#b98c60','#e3b37c'];
    for(const side of [-1,1]){view.box(px+sideX*side*.11+forwardX*side*step,py+sideY*side*.11+forwardY*side*step,0,.15,.19,.21,boots);view.box(px+sideX*side*.26-forwardX*side*step,py+sideY*side*.26-forwardY*side*step,.23+bob,.12,.14,.27,cloth);}
    view.box(px,py,.19+bob,.38,.32,.30,cloth);view.box(px-forwardX*.16,py-forwardY*.16,.23+bob,.27,.19,.23,boots);view.box(px,py,.49+bob,.30,.29,.22,skin);view.box(px,py,.70+bob,.36,.36,.05,boots);view.label(px,py,.98,'YOU','#a7f3d0');
    if(hazard&&view.visible(hazard.x,hazard.y)){
      view.box(hazard.x,hazard.y,.28,.34,.34,.13,['#fce7ad','#b68136','#f6cf73']);
      view.shadow(hazard.x,hazard.y,.33,.33);
    }
    view.end();
  }
  draw.resetMotion=()=>{pose=null;clock=0;};draw.dispose=()=>view.dispose();return draw;
}
