// Shared nonlethal arcade recovery. No health grading or loss of deposited answers.
export const RECOVERY=Object.freeze({protection:1,stagger:.18});
export function createRecovery({player,crystals,mobility}){
 let left=0,events=[];
 function tick(dt){left=Math.max(0,left-dt);}
 function contact(kind){
  if((kind!=='wave'&&kind!=='orb')||left>0||player.protected)return false;
  // Deposited choices remain secure during recovery.
  crystals.cancelAttack();left=RECOVERY.protection;
  const returned=true;mobility.returnToStart(RECOVERY.stagger);
  const event={kind,returned};events.push(event);if(events.length>8)events.shift();return event;
 }
 return {tick,contact,remaining:()=>left,drain(){const result=events;events=[];return result;}};
}
