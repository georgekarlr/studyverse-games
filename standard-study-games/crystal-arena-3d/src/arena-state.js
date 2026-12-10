import {createArenaLayout,boundPoint} from './gameplay/arena-layout.js';
import {createCrystalSystem} from './gameplay/crystal-system.js';
export function createArenaState(item){
 const layout=createArenaLayout(item.options.length),crystals=createCrystalSystem(item.options,layout);
 const player={...layout.start,heading:0},movement={x:0,z:0};let phase='playing',paused=false,elapsed=0;
 const active=()=>phase==='playing'&&!paused;
 function setMovement(x,z){const n=Math.max(1,Math.hypot(x,z));movement.x=x/n;movement.z=z/n;}
 function pause(value){paused=!!value;if(paused)setMovement(0,0);}
 function step(dt){
  if(!active())return;elapsed+=dt;
  if(Math.hypot(movement.x,movement.z)>.001){player.heading=Math.atan2(movement.x,movement.z);Object.assign(player,boundPoint({x:player.x+movement.x*5*dt,z:player.z+movement.z*5*dt},layout.radius-.4));}
 }
 function beginSubmit(){if(phase!=='playing'||!paused)return null;const ids=crystals.snapshot();if(!ids.length)return null;phase='submitting';return ids;}
 return {layout,player,crystals,active,setMovement,pause,step,beginSubmit,finish(ok){if(phase==='submitting')phase=ok?'submitted':'uncertain';},exit(){phase='exited';pause(true);},phase:()=>phase,view:()=>({layout,player:{...player},crystals:crystals.view(),phase,paused,elapsed})};
}
