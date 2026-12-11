// Existing offline-authored ring and energyArc assets. Opaque narrow
// surfaces replace overlapping translucent shells without changing shield rules.
export function renderShieldVisuals({player,boss,guardianAegis,barrier,blockedFlash,showGuardian,t,reducedMotion,draw,transform}){
 function shield(actor,y,r,color,flash){
  const yaw=reducedMotion?0:t*.35;
  const glow=flash>0?1.15:.65;
  draw('energyArc',transform(actor.x,y,actor.z,r,r,r,yaw,.18,0),color,glow,.25);
  draw('energyArc',transform(actor.x,y,actor.z,r*.92,r*.92,r*.92,yaw+Math.PI/2,-.18,0),color,glow,.25);
 }
 if(showGuardian&&guardianAegis?.active)shield(boss,2.25,1.95,'violet',guardianAegis.flash);
 if(barrier>0)shield(player,1.12,1.05,'cyan',blockedFlash);
}
