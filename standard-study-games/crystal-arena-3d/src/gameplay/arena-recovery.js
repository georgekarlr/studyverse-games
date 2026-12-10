// Shared nonlethal arcade recovery. No health grading or loss of deposited answers.
export const RECOVERY=Object.freeze({protection:1,stagger:.18});
export function createRecovery({player,crystals,mobility}){
 let left=0,events=[];
 function tick(dt){left=Math.max(0,left-dt);}
 function contact(kind){
  if(left>0||player.protected)return false;
  // Drop before relocating: the crystal remains at the impact site (or nearest legal ground).
  const carried=crystals.carried(),letter=crystals.drop(player);left=RECOVERY.protection;
  const returned=kind==='wave';if(returned)mobility.returnToStart(RECOVERY.stagger);else mobility.stagger(RECOVERY.stagger);
  const event={kind,letter,id:carried?.id??null,returned};events.push(event);if(events.length>8)events.shift();return event;
 }
 return {tick,contact,remaining:()=>left,drain(){const result=events;events=[];return result;}};
}
