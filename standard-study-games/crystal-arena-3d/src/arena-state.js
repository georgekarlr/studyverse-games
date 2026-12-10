import {createArenaLayout} from './gameplay/arena-layout.js';
import {createCrystalSystem} from './gameplay/crystal-system.js';
import {createPlayerMobility} from './gameplay/player-mobility.js';
import {createHazards} from './gameplay/arena-hazards.js';
import {createRecovery} from './gameplay/arena-recovery.js';
import {createRiftWraith} from './gameplay/rift-wraith.js';
export function createArenaState(item){
 const layout=createArenaLayout(item.options.length),crystals=createCrystalSystem(item.options,layout),mobility=createPlayerMobility(layout.start,layout.radius-.4),player=mobility.player;
 const recovery=createRecovery({player,crystals,mobility}),hazards=createHazards(layout,recovery.contact),wraith=createRiftWraith(layout,crystals,recovery.contact);
 let phase='playing',paused=false,elapsed=0;
 const active=()=>phase==='playing'&&!paused;
 function pause(value){paused=!!value;if(paused)mobility.halt();}
 function step(dt){if(!active())return;elapsed+=dt;const previous={x:player.x,z:player.z};recovery.tick(dt);mobility.step(dt);crystals.tick(dt,player);hazards.tick(dt,player,previous);const previousWraith=wraith.position();wraith.tick(dt,player);wraith.applyWave(hazards.sweep(),previousWraith);}
 function beginSubmit(){if(phase!=='playing'||!paused)return null;const ids=crystals.snapshot();if(!ids.length)return null;phase='submitting';return ids;}
 return {layout,player,crystals,active,hazardStatus:hazards.status,enemyStatus:wraith.status,drainEvents:()=>[...recovery.drain(),...wraith.drain().map(e=>({...e,kind:'wraith-'+e.kind}))],setMovement:mobility.setMovement,pause,step,attack:id=>active()?crystals.strike(player,id):{kind:'inactive'},useSkill:kind=>active()&&mobility.use(kind),skillReady:kind=>active()&&mobility.ready(kind),cooldowns:mobility.cooldowns,revision:mobility.revision,beginSubmit,finish(ok){if(phase==='submitting')phase=ok?'submitted':'uncertain';},exit(){phase='exited';pause(true);},phase:()=>phase,view:()=>({layout,player:mobility.view(),crystals:crystals.view(),interaction:crystals.target(player),attackTarget:crystals.attackTarget(player),pulse:crystals.pulse(),hazards:hazards.view(),wraith:wraith.view(),recovery:recovery.remaining(),phase,paused,elapsed})};
}
