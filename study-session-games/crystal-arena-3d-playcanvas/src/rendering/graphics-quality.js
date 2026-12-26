// Fixed render-only configuration. Performance samples never change rendering settings.
export const FIXED_GRAPHICS=Object.freeze({name:'Medium',scale:.75,pixels:1200000,shadow:512,shadowEvery:2,lod:30,staticLow:true});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createGraphicsQuality(){
 const intervals=new Float64Array(240),sorted=new Float64Array(240);
 let last=null,ema=0,samples=0,cursor=0,count=0,report=null,dirty=true,p50=null,p95=null,worst=null,longFrames=0;
 function resetClock(){last=null;}
 function config(){return FIXED_GRAPHICS;}
 function sample(now,active,next){
  report=next;
  if(!active){resetClock();return;}
  if(last===null){last=now;return;}
  const raw=Math.max(0,now-last),delta=clamp(raw,1,250);last=now;
  ema=samples?ema*.92+delta*.08:delta;samples++;
  intervals[cursor]=raw;cursor=(cursor+1)%intervals.length;count=Math.min(count+1,intervals.length);dirty=true;
 }
 function view(){
  if(!report)return {config:FIXED_GRAPHICS,stats:null};
  if(dirty&&count){sorted.set(intervals.subarray(0,count));const values=sorted.subarray(0,count);values.sort();p50=values[Math.ceil(count*.5)-1];p95=values[Math.ceil(count*.95)-1];worst=values[count-1];longFrames=0;for(let i=0;i<count;i++)if(intervals[i]>=50)longFrames++;dirty=false;}
  return {config:FIXED_GRAPHICS,stats:{...report,frameMs:samples?ema:null,p50,p95,worst,longFrames}};
 }
 return {config,sample,resetClock,view};
}
