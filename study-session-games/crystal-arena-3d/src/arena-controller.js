import {interpolateView} from './rendering/presentation-clock.js';
// Fixed authoritative simulation. Display interpolation never writes back to state.
export function createArenaController({state,draw,onFrame,onDisconnect,root}){
 const step=1/60;let frame=0,last=null,accumulator=0,closed=false,drawKey='',previous=null,current=null,discarded=0;
 function resetClock(){last=null;accumulator=0;previous=current=null;}
 function loop(now){
  frame=0;if(closed)return;if(!root.isConnected){onDisconnect();return;}
  const active=(state.active()||state.phase()==='complete'&&!state.view().paused)&&!document.hidden;
  if(active){const raw=last===null?0:Math.max(0,(now-last)/1000),delta=Math.min(.1,raw);discarded+=Math.max(0,raw-delta)*1000;last=now;accumulator+=delta;while(accumulator>=step){previous=current||state.view();state.step(step);current=state.view();accumulator-=step;}}
  else resetClock();
  const key=[state.phase(),state.active(),state.crystals.revision(),state.revision(),state.player.x,state.player.z,root.clientWidth,root.clientHeight,window.devicePixelRatio].join('|');
  const changed=key!==drawKey;if(changed){drawKey=key;current=state.view();onFrame(current);}
  if(active||changed){current=current||state.view();const view=active?interpolateView(previous,current,accumulator/step):current;draw({...view,presentation:{backlogMs:accumulator*1000,discardedMs:discarded}});}
  if(!closed)frame=requestAnimationFrame(loop);
 }
 return {start(){if(!closed&&!frame)frame=requestAnimationFrame(loop);},resetClock,invalidate(){drawKey='';previous=current=null;},dispose(){closed=true;if(frame)cancelAnimationFrame(frame);frame=0;resetClock();}};
}
