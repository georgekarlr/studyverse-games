import {createCrystalViewport} from './rendering/viewport.js';
import {display} from './platform-display.js';
import {interpolateView} from './rendering/presentation-clock.js';
// Fixed authoritative simulation. Display interpolation never writes back to state.
export function createArenaController({state,draw,onFrame,onDisconnect,root}){
 const step=1/60;let frame=0,last=null,accumulator=0,closed=false,invalidated=true,previous=null,current=null,discarded=0;
 const viewport=createCrystalViewport(root);
 let physicsMs=0;
 let lastPhase,lastActive,lastCrystals,lastRevision,lastX,lastZ,lastWidth,lastHeight,lastDpr;
 function needsUpdate(){
  const {width,height,dpr}=viewport.read(),phase=state.phase(),playing=state.active();
  const crystals=state.crystals.revision(),revision=state.revision(),{x,z}=state.player;
  if(!invalidated&&phase===lastPhase&&playing===lastActive&&crystals===lastCrystals&&revision===lastRevision&&
    x===lastX&&z===lastZ&&width===lastWidth&&height===lastHeight&&dpr===lastDpr)return false;
  invalidated=false;lastPhase=phase;lastActive=playing;lastCrystals=crystals;lastRevision=revision;
  lastX=x;lastZ=z;lastWidth=width;lastHeight=height;lastDpr=dpr;
  return true;
 }
 function resetClock(){physicsMs=0;last=null;accumulator=0;previous=current=null;}
 function loop(now){
  frame=0;if(closed)return;if(!root.isConnected){viewport.dispose();onDisconnect();return;}
  const active=(state.active()||state.phase()==='complete'&&!state.paused)&&!document.hidden;
  if(active){const started=performance.now(),raw=last===null?0:Math.max(0,(now-last)/1000),delta=Math.min(3*step,raw);discarded+=Math.max(0,raw-delta)*1000;last=now;accumulator+=delta;while(accumulator>=step){previous=current||state.view();state.step(step);current=state.view();accumulator-=step;}physicsMs+=performance.now()-started;}
  else resetClock();
  const changed=needsUpdate();
  if(changed){current=state.view();onFrame(current);}
  if(active?display.due():changed){current=current||state.view();const view=active?interpolateView(previous,current,accumulator/step):current;draw({...view,presentation:{physicsMs,backlogMs:accumulator*1000,discardedMs:discarded}});physicsMs=0;}
  if(!closed)frame=requestAnimationFrame(loop);
 }
 return {start(){if(!closed&&!frame)frame=requestAnimationFrame(loop);},resetClock,invalidate(){invalidated=true;previous=current=null;},dispose(){closed=true;viewport.dispose();if(frame)cancelAnimationFrame(frame);frame=0;resetClock();}};
}
