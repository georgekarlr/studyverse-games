// Bounded fixed simulation steps. Pauses discard partial time, not study state.
export function createArenaFixedClock(){
 const step=1/60,maxSteps=6;let accumulator=0;
 return {reset(){accumulator=0;},advance(seconds,active,update){
  if(!active||!Number.isFinite(seconds)||seconds<0){accumulator=0;return;}
  accumulator=Math.min(step*maxSteps,accumulator+Math.min(.1,seconds));
  let count=0;while(accumulator+1e-9>=step&&count++<maxSteps){accumulator=Math.max(0,accumulator-step);if(update(step)===false){accumulator=0;break;}}
 }};
}
