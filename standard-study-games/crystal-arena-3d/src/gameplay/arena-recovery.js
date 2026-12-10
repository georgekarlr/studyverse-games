// Shared nonlethal arcade recovery. No health grading or loss of deposited answers.
export const RECOVERY=Object.freeze({protection:1,stagger:.18});
export function createRecovery({player,crystals,mobility}){
 let left=0,events=[];
 function tick(dt){left=Math.max(0,left-dt);}
 function contact(kind){
  if(left>0||player.protected)return false;
  // Reform the answer as a passive carrier before relocating the avatar.
  const carried=crystals.carried(),letter=crystals.reform(player);left=RECOVERY.protection;
  const returned=kind==='wave'||kind==='orb';if(returned)mobility.returnToStart(RECOVERY.stagger);else mobility.stagger(RECOVERY.stagger);
  const event={kind,letter,id:carried?.id??null,returned};events.push(event);if(events.length>8)events.shift();return event;
 }
 return {tick,contact,remaining:()=>left,drain(){const result=events;events=[];return result;}};
}
