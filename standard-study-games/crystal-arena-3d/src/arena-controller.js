// Fixed simulation clock; never accrue elapsed gameplay time while suspended.
export function createArenaController({state,draw,onFrame,onDisconnect,root}){
 const step=1/60;let frame=0,last=null,accumulator=0,closed=false,drawKey='';
 function resetClock(){last=null;accumulator=0;}
 function loop(now){
  frame=0;if(closed)return;if(!root.isConnected){onDisconnect();return;}
  if(state.active()&&!document.hidden){const delta=last===null?0:Math.min(.1,Math.max(0,(now-last)/1000));last=now;accumulator+=delta;while(accumulator>=step){state.step(step);accumulator-=step;}}
  else resetClock();
  const key=[state.phase(),state.active(),state.crystals.revision(),state.revision(),state.player.x,state.player.z,root.clientWidth,root.clientHeight,window.devicePixelRatio].join('|');if(key!==drawKey){drawKey=key;const view=state.view();draw(view);onFrame(view);}if(!closed)frame=requestAnimationFrame(loop);
 }
 return {start(){if(!closed&&!frame)frame=requestAnimationFrame(loop);},resetClock,invalidate(){drawKey='';},dispose(){closed=true;if(frame)cancelAnimationFrame(frame);frame=0;resetClock();}};
}
