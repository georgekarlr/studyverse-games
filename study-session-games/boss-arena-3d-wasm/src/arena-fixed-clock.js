// Keep a bounded backlog through ordinary foreground stalls. Never run
// unbounded catch-up work or advance a suspended encounter.
export function createArenaFixedClock(){
 const step=1/60,maxSteps=6,maxDebt=.25;let accumulator=0,discarded=0,steps=0;
 return {reset(){accumulator=0;discarded=steps=0;},advance(seconds,active,update,canContinue=()=>true){
  discarded=steps=0;if(!active||!Number.isFinite(seconds)||seconds<0){accumulator=0;return;}
  const total=accumulator+seconds;accumulator=Math.min(maxDebt,total);discarded=Math.max(0,total-accumulator);
  while(accumulator+1e-9>=step&&steps<maxSteps){accumulator=Math.max(0,accumulator-step);steps++;if(update(step)===false){accumulator=0;break;}if(steps>=2&&!canContinue())break;}
 },alpha:()=>Math.min(1,accumulator/step),discarded:()=>discarded,steps:()=>steps,debt:()=>accumulator};
}
