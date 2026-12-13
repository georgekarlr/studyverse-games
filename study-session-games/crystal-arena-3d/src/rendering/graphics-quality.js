// Fixed render-only configuration. Performance samples never change rendering settings.
export const FIXED_GRAPHICS=Object.freeze({name:'Fixed',scale:1,pixels:2000000,shadow:1024,shadowEvery:1,lod:16,staticLow:false});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createGraphicsQuality(){
 let last=null,ema=0,samples=0,stats=null,intervals=[];
 function resetClock(){last=null;}
 function config(){return FIXED_GRAPHICS;}
 function sample(now,active,report){
  stats={...report,frameMs:samples?ema:null,p95:intervals.length?intervals.slice().sort((a,b)=>a-b)[Math.ceil(intervals.length*.95)-1]:null,worst:intervals.length?Math.max(...intervals):null};
  if(!active){resetClock();return;}
  if(last===null){last=now;return;}
  const raw=Math.max(0,now-last),delta=clamp(raw,1,250);last=now;
  ema=samples?ema*.92+delta*.08:delta;samples++;stats.frameMs=ema;intervals.push(raw);if(intervals.length>240)intervals.shift();const sorted=intervals.slice().sort((a,b)=>a-b);stats.p95=sorted[Math.ceil(sorted.length*.95)-1];stats.worst=sorted[sorted.length-1];
 }
 return {config,sample,resetClock,view:()=>({config:FIXED_GRAPHICS,stats:stats?{...stats}:null})};
}
