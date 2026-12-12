// Presentation-only: both effects use the existing authoritative shield state.
const HERO_TINT=Object.freeze([.16,.82,1]),GUARDIAN_TINT=Object.freeze([.69,.37,1]);
export function createShieldPlan(){const hero={},guardian={},shells=[],arcs=[],out={shells,arcs};return {select({player,boss,guardianAegis,barrier,blockedFlash,showGuardian,t,reducedMotion,quality,resolutionScale=1,available,eye,width,height}){
 shells.length=arcs.length=0;
 function add(s,actor,r,h,color,tint,flash){
  const distance=Math.hypot(eye[0]-actor.x,eye[1]-h*.5,eye[2]-actor.z),bound=Math.hypot(r,h*.5),depth=Math.sqrt(Math.max(.001,distance*distance-bound*bound)),diameter=1.732*height*bound/depth,coverage=diameter*diameter/(width*height);
  // Conservative screen-pressure heuristic with hysteresis. No driver reads.
  const transparent=available&&quality!=='Medium'&&resolutionScale>=.75&&distance>bound*(s.transparent?1.08:1.18)&&coverage<(s.transparent?1.9:1.6);
  Object.assign(s,{actor,r,h,color,tint,flash:Math.max(0,Math.min(1,Number(flash)||0)),t,reducedMotion,distance,transparent});
  (transparent?shells:arcs).push(s);
 }
 if(showGuardian&&guardianAegis?.active)add(guardian,boss,2.35,4.65,'violet',GUARDIAN_TINT,guardianAegis.flash);else guardian.transparent=false;
 if(barrier>0)add(hero,player,1.42,2.55,'cyan',HERO_TINT,blockedFlash);else hero.transparent=false;
 if(shells.length===2&&shells[0].distance<shells[1].distance){const a=shells[0];shells[0]=shells[1];shells[1]=a;}
 return out;}};}
export function renderOpaqueShieldArcs(arcs,draw,transform){
 for(const s of arcs){const {actor,color,flash,t,reducedMotion}=s,y=color==='violet'?2.25:1.12,r=color==='violet'?1.95:1.05,yaw=reducedMotion?0:t*.35,glow=flash>0?1.15:.65;
  draw('energyArc',transform(actor.x,y,actor.z,r,r,r,yaw,.18,0),color,glow,.25);
  draw('energyArc',transform(actor.x,y,actor.z,r*.92,r*.92,r*.92,yaw+Math.PI/2,-.18,0),color,glow,.25);
 }
}
// Compatibility helper for existing opaque fallback callers/tests.
export function renderShieldVisuals(input){const plan=createShieldPlan().select({...input,available:false,eye:[0,5,12],width:1,height:1});renderOpaqueShieldArcs(plan.arcs,input.draw,input.transform);}
