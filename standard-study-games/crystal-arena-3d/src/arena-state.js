import {createArenaLayout} from './gameplay/arena-layout.js';
import {createCrystalSystem} from './gameplay/crystal-system.js';
import {createPlayerMobility} from './gameplay/player-mobility.js';
export function createArenaState(item){
 const layout=createArenaLayout(item.options.length),crystals=createCrystalSystem(item.options,layout),mobility=createPlayerMobility(layout.start,layout.radius-.4),player=mobility.player;
 let phase='playing',paused=false,elapsed=0;
 const active=()=>phase==='playing'&&!paused;
 function pause(value){paused=!!value;if(paused)mobility.halt();}
 function step(dt){if(!active())return;elapsed+=dt;mobility.step(dt);crystals.tick(dt);}
 function beginSubmit(){if(phase!=='playing'||!paused)return null;const ids=crystals.snapshot();if(!ids.length)return null;phase='submitting';return ids;}
 return {layout,player,crystals,active,setMovement:mobility.setMovement,pause,step,useSkill:kind=>active()&&mobility.use(kind),skillReady:kind=>active()&&mobility.ready(kind),cooldowns:mobility.cooldowns,revision:mobility.revision,beginSubmit,finish(ok){if(phase==='submitting')phase=ok?'submitted':'uncertain';},exit(){phase='exited';pause(true);},phase:()=>phase,view:()=>({layout,player:mobility.view(),crystals:crystals.view(),interaction:crystals.target(player),phase,paused,elapsed})};
}
