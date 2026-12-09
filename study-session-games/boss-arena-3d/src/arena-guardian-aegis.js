// A fixed simulation-time cycle for the fictional guardian's magical shield.
export const GUARDIAN_AEGIS=Object.freeze({active:3,recharge:2});
export function createGuardianAegis(){
 let active=true,remaining=GUARDIAN_AEGIS.active,flash=0;
 function tick(dt){
  let time=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0));
  flash=Math.max(0,flash-time);
  while(time>0){
   if(remaining-time>1e-9){remaining-=time;break;}
   time=Math.max(0,time-remaining);
   active=!active;
   remaining=active?GUARDIAN_AEGIS.active:GUARDIAN_AEGIS.recharge;
   flash=0;
  }
 }
 function absorb(){if(!active)return false;flash=.24;return true;}
 function view(){const duration=active?GUARDIAN_AEGIS.active:GUARDIAN_AEGIS.recharge;return {active,remaining,duration,progress:active?remaining/duration:1-remaining/duration,flash};}
 return {tick,absorb,view,clearFlash(){flash=0;}};
}
