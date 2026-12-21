import {physics} from '../../visibility.js';

// The same warning, interval and launch speed as the Crystal Arena tower.
const interval=3,warning=.65,release=.24;
export const PROJECTILE_LIMIT=16;
export const VOLLEY_SPACING=.33;
export const RELEASE_TIME=release;

export function createFireballs(layout,sound,damage){
  const bolts=[],tower=layout.tower;
  let untilCharge=interval,charging=0,recoil=0;
  function launch(source,angle,speed,fromTower){
    if(bolts.length>=PROJECTILE_LIMIT)return;
    bolts.push({age:0,x:source.x,z:source.z,dx:Math.sin(angle)*speed,dz:Math.cos(angle)*speed,angle,fromTower});
  }
  function volley(origin,aim){
    for(let i=-aim.spread;i<=aim.spread;i++)launch(origin,aim.angle+i*VOLLEY_SPACING,aim.speed,false);
  }
  function step(dt,player){
    recoil=Math.max(0,recoil-dt);
    untilCharge-=dt;
    if(charging>0){
      charging=Math.max(0,charging-dt);
      if(!charging){
        const angle=Math.atan2(player.x-tower.x,player.z-tower.z);
        launch(tower,angle,5.8,true);
        recoil=release;
      }
    }else if(untilCharge<=0){
      charging=warning;untilCharge+=interval;sound('orb');
    }
    if(!bolts.length)return;
    // One bounded WASM batch for both sources. Each record uses six doubles.
    const {kernel,data}=physics();
    for(let i=0;i<bolts.length;i++){
      const b=bolts[i],at=i*6;
      data[at]=b.x;data[at+1]=b.z;data[at+2]=b.dx;data[at+3]=b.dz;data[at+4]=b.age;
    }
    kernel.orbs(bolts.length,dt,player.x,player.z);
    for(let i=bolts.length-1;i>=0;i--){
      const b=bolts[i],at=i*6;
      b.x=data[at];b.z=data[at+1];b.age=data[at+4];
      if(data[at+5]===2)damage(b.fromTower?8:12);
      if(data[at+5]||Math.hypot(b.x,b.z)>layout.radius)bolts.splice(i,1);
    }
  }
  function view(){
    return {...tower,charging:charging>0,remaining:charging||untilCharge+warning,
      clip:charging?'charge':recoil?'release':'base',
      time:charging?1-charging/warning:recoil?1-recoil/release:0};
  }
  function reset(){bolts.length=0;untilCharge=interval;charging=recoil=0;}
  return {bolts,step,volley,reset,view};
}

// Stay outside the pedestal even when a dash or blink ends next to it.
export function clearTower(actor,tower,radius){
  const x=actor.x-tower.x,z=actor.z-tower.z,d=Math.hypot(x,z);
  if(d>=radius)return;
  actor.x=tower.x+(d?x/d:0)*radius;
  actor.z=tower.z+(d?z/d:1)*radius;
}
